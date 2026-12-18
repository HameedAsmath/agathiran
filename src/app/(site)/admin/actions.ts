"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, getCurrentUser, AuthorizationError } from "@/lib/auth/session";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";
import { triggerDispatch } from "@/lib/notify/trigger";

const uuid = z.guid();

async function requireSuperAdmin() {
  const user = await requirePermission("roles.manage");
  if (!user.isSuperAdmin) throw new AuthorizationError("forbidden");
  return user;
}

// ---------------------------------------------------------------- users

export async function approveVolunteerAction(userId: string): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("users.approve");
    const id = uuid.parse(userId);
    const supabase = await createClient();
    const { error } = await supabase.rpc("approve_volunteer", { p_user: id });
    if (error) return { ok: false, error: pgErrorKey(error) };
    triggerDispatch();
    revalidatePath("/admin", "layout");
    return { ok: true };
  });
}

const statusSchema = z.object({
  userId: uuid,
  status: z.enum(["active", "disabled", "archived"]),
  reason: z.string().trim().max(500).optional(),
});

export async function setAccountStatusAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    const p = statusSchema.parse(input);
    await requirePermission(p.status === "archived" ? "users.archive" : "users.manage");
    const supabase = await createClient();
    const { error } = await supabase.rpc("set_account_status", {
      p_user: p.userId,
      p_status: p.status,
      p_reason: p.reason || undefined,
    });
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin", "layout");
    return { ok: true };
  });
}

const roleSchema = z.object({
  userId: uuid,
  roleKey: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),
  districtId: z.number().int().positive().nullable().optional(),
  remove: z.boolean().optional(),
  /** The person is still waiting for approval: approve them first, then assign. */
  approveFirst: z.boolean().optional(),
});

/** Plain-language reasons instead of "something went wrong". */
function roleErrorKey(error: { code?: string; message?: string }): string {
  const m = error.message ?? "";
  if (m.includes("Approve the account")) return "roleNeedsActiveAccount";
  if (m.includes("your own roles")) return "cannotChangeOwnRoles";
  if (m.includes("At least one Super Admin")) return "lastSuperAdmin";
  if (error.code === "23505") return "roleAlreadyAssigned";
  return pgErrorKey(error);
}

export async function changeRoleAction(input: unknown): Promise<ActionResult<{ approved?: boolean }>> {
  return guarded(async () => {
    const parsed = roleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "generic" };
    const p = parsed.data;
    // Staff-role changes: the database also enforces super-admin-only.
    const user = await requirePermission("users.approve");
    if (p.roleKey !== "volunteer" && !user.isSuperAdmin) return { ok: false, error: "notAllowed" };
    const supabase = await createClient();

    let approved = false;
    if (p.approveFirst && !p.remove) {
      const { data: target } = await supabase.from("profiles").select("account_status").eq("id", p.userId).maybeSingle();
      if (target?.account_status === "pending") {
        const { error } = await supabase.rpc("approve_volunteer", { p_user: p.userId });
        if (error) return { ok: false, error: roleErrorKey(error) };
        approved = true;
        triggerDispatch(); // "welcome, you're approved" notification
      }
    }

    const args = { p_user: p.userId, p_role_key: p.roleKey, p_district: p.districtId ?? undefined };
    const { error } = p.remove ? await supabase.rpc("remove_role", args) : await supabase.rpc("assign_role", args);
    // Approving already gives the volunteer role, so "already has it" is fine there.
    if (error && !(approved && p.roleKey === "volunteer" && error.code === "23505")) return { ok: false, error: roleErrorKey(error) };
    revalidatePath(`/admin/users/${p.userId}`);
    if (approved) revalidatePath("/admin", "layout");
    return { ok: true, data: { approved } };
  });
}

export async function setUserTagsAction(userId: string, tagIds: string[]): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requirePermission("tags.assign");
    const id = uuid.parse(userId);
    const ids = z.array(uuid).max(100).parse(tagIds);
    const supabase = await createClient();
    const { data: current } = await supabase.from("user_tag_assignments").select("tag_id").eq("user_id", id);
    const have = new Set((current ?? []).map((r) => r.tag_id));
    const want = new Set(ids);
    const toAdd = ids.filter((t) => !have.has(t));
    const toRemove = [...have].filter((t) => !want.has(t));
    if (toRemove.length) {
      const { error } = await supabase.from("user_tag_assignments").delete().eq("user_id", id).in("tag_id", toRemove);
      if (error) return { ok: false, error: pgErrorKey(error) };
    }
    if (toAdd.length) {
      const { error } = await supabase
        .from("user_tag_assignments")
        .insert(toAdd.map((tag_id) => ({ user_id: id, tag_id, assigned_by: user.id })));
      if (error) return { ok: false, error: pgErrorKey(error) };
    }
    revalidatePath(`/admin/users/${id}`);
    return { ok: true };
  });
}

// ---------------------------------------------------------------- roles

const newRoleSchema = z.object({
  name: z.string().trim().min(3).max(60),
  nameTa: z.string().trim().max(60).optional(),
  description: z.string().trim().max(300).optional(),
});

export async function createRoleAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return guarded(async () => {
    const user = await requireSuperAdmin();
    const p = newRoleSchema.parse(input);
    const key =
      p.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 36) || "role";
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("roles")
      .insert({ key: /^[a-z]/.test(key) ? key : `r_${key}`, name: p.name, name_ta: p.nameTa || null, description: p.description || null, is_staff: true, created_by: user.id })
      .select("id")
      .single();
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/roles");
    return { ok: true, data: { id: data.id } };
  });
}

export async function setRolePermissionsAction(roleId: string, keys: string[]): Promise<ActionResult> {
  return guarded(async () => {
    await requireSuperAdmin();
    const id = uuid.parse(roleId);
    const perms = z.array(z.string().regex(/^[a-z_]+\.[a-z_]+$/)).max(100).parse(keys);
    const supabase = await createClient();
    const { error } = await supabase.rpc("set_role_permissions", { p_role: id, p_keys: perms });
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/roles");
    return { ok: true };
  });
}

export async function deleteRoleAction(roleId: string): Promise<ActionResult> {
  return guarded(async () => {
    await requireSuperAdmin();
    const id = uuid.parse(roleId);
    const supabase = await createClient();
    const { error } = await supabase.from("roles").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("is_system", false);
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/roles");
    return { ok: true };
  });
}

// ---------------------------------------------------------------- tags

const tagSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1).max(60),
  color: z.enum(["teal", "amber", "blue", "rose", "violet", "slate", "green"]),
  description: z.string().trim().max(200).optional(),
});

export async function saveTagAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requirePermission("tags.manage");
    const p = tagSchema.parse(input);
    const supabase = await createClient();
    const row = { name: p.name, color: p.color, description: p.description || null };
    const { error } = p.id
      ? await supabase.from("tags").update(row).eq("id", p.id)
      : await supabase.from("tags").insert({ ...row, created_by: user.id });
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/tags");
    return { ok: true };
  });
}

/** Soft delete: the tag disappears from lists and filters; assignments are removed. */
export async function deleteTagAction(tagId: string): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("tags.manage");
    const id = uuid.parse(tagId);
    const supabase = await createClient();
    const { error } = await supabase.from("tags").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    if (error) return { ok: false, error: pgErrorKey(error) };
    await supabase.from("user_tag_assignments").delete().eq("tag_id", id);
    revalidatePath("/admin/tags");
    return { ok: true };
  });
}

// ---------------------------------------------------------------- locations

const locationSchema = z.object({
  districtId: z.number().int().positive(),
  nameEn: z.string().trim().min(2).max(80),
  nameTa: z.string().trim().min(1).max(80),
});

export async function createLocationAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("locations.manage");
    const p = locationSchema.parse(input);
    const supabase = await createClient();
    const { error } = await supabase
      .from("supported_locations")
      .insert({ district_id: p.districtId, name_en: p.nameEn, name_ta: p.nameTa });
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/locations");
    return { ok: true };
  });
}

export async function toggleLocationAction(id: number, active: boolean): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("locations.manage");
    const supabase = await createClient();
    const { error } = await supabase.from("supported_locations").update({ is_active: active }).eq("id", z.number().int().parse(id));
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/locations");
    return { ok: true };
  });
}

// ---------------------------------------------------------------- documents

/** Short-lived (60 s) signed link to a private document. Every open is logged. */
export async function openDocumentAction(documentId: string): Promise<ActionResult<{ url: string }>> {
  return guarded(async () => {
    const user = await requirePermission("documents.verify");
    const id = uuid.parse(documentId);
    const supabase = await createClient();
    const { data: doc } = await supabase
      .from("uploaded_documents")
      .select("id, storage_bucket, storage_path, owner_id")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (!doc) return { ok: false, error: "notFound" };
    await supabase.from("document_access_logs").insert({ document_id: id, accessed_by: user.id, action: "view" });
    const { data, error } = await supabase.storage.from(doc.storage_bucket).createSignedUrl(doc.storage_path, 60);
    if (error || !data) return { ok: false, error: "generic" };
    return { ok: true, data: { url: data.signedUrl } };
  });
}

const reviewSchema = z.object({
  documentId: uuid,
  decision: z.enum(["verified", "rejected_document"]),
  note: z.string().trim().max(500).optional(),
});

export async function reviewDocumentAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("documents.verify");
    const p = reviewSchema.parse(input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("review_document", {
      p_document: p.documentId,
      p_decision: p.decision,
      p_note: p.note || undefined,
    });
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin", "layout");
    return { ok: true };
  });
}

/** Lightweight check used by client components to show/hide admin-only controls. */
export async function whoAmIAction(): Promise<{ isSuperAdmin: boolean } | null> {
  const user = await getCurrentUser();
  return user ? { isSuperAdmin: user.isSuperAdmin } : null;
}

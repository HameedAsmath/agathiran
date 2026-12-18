"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Lock, Plus, ShieldAlert, Trash2 } from "lucide-react";
import {
  createRoleAction,
  deleteRoleAction,
  setRolePermissionsAction,
} from "@/app/(site)/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAdminAction } from "./use-sensitive-action";
import { OptionGroup } from "@/components/ui/option-group";

type Permission = {
  key: string;
  module: string;
  label: string;
  description: string | null;
  is_sensitive: boolean;
};
type Role = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  is_system: boolean;
  members: number;
  permissions: string[];
};

const FIXED = ["super_admin", "volunteer"];

export function RoleEditor({
  roles,
  permissions,
}: {
  roles: Role[];
  permissions: Permission[];
}) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [selectedId, setSelectedId] = React.useState<string | undefined>(
    roles.find((r) => !FIXED.includes(r.key))?.id ?? roles[0]?.id,
  );
  const selected = roles.find((r) => r.id === selectedId);
  const [checked, setChecked] = React.useState<Set<string>>(
    new Set(selected?.permissions),
  );
  const [creating, setCreating] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const select = (id: string | undefined) => {
    setSelectedId(id);
    setChecked(new Set(roles.find((r) => r.id === id)?.permissions));
  };

  const modules = Array.from(new Set(permissions.map((p) => p.module)));
  const fixed = selected ? FIXED.includes(selected.key) : true;
  const dirty = selected
    ? [...checked].sort().join() !== [...selected.permissions].sort().join()
    : false;

  const toggle = (key: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
      <div className="space-y-3">
        <ul className="space-y-1" aria-label={t("rolesList")}>
          {roles.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => select(r.id)}
                aria-current={r.id === selectedId ? "true" : undefined}
                className="flex min-h-12 w-full items-center gap-2 rounded-lg px-3 text-left aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground hover:bg-secondary aria-[current=true]:hover:bg-primary"
              >
                <span className="flex-1">
                  <span className="block font-semibold">{r.name}</span>
                  <span className="block text-xs opacity-80">
                    {t("memberCount", { count: r.members })}
                  </span>
                </span>
                {r.is_system ? (
                  <Lock className="size-4" aria-label={t("systemRole")} />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setCreating(true)}
        >
          <Plus aria-hidden="true" /> {t("newRole")}
        </Button>
      </div>

      {selected ? (
        <section
          aria-labelledby="matrix-title"
          className="rounded-2xl border bg-card p-5"
        >
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex-1">
              <h2 id="matrix-title" className="font-sans text-xl font-semibold">
                {selected.name}
              </h2>
              {selected.description ? (
                <p className="text-muted-foreground">{selected.description}</p>
              ) : null}
            </div>
            {!selected.is_system ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 aria-hidden="true" /> {t("deleteRole")}
              </Button>
            ) : null}
          </div>
          {fixed ? (
            <p className="mt-3 rounded-lg bg-secondary p-3 text-sm">
              {selected.key === "super_admin"
                ? t("superAdminAll")
                : t("volunteerFixed")}
            </p>
          ) : null}
          <div className="mt-4 space-y-3">
            {modules.map((m) => {
              const inModule = permissions.filter((p) => p.module === m);
              const onCount = inModule.filter(
                (p) => selected?.key === "super_admin" || checked.has(p.key),
              ).length;
              return (
                <OptionGroup
                  key={m}
                  legend={t(`modules.${m}`)}
                  total={inModule.length}
                  selectedCount={onCount}
                  selectedLabels={inModule
                    .filter((p) => checked.has(p.key))
                    .map((p) =>
                      t.has(`perm.${p.key.replace(".", "_")}`)
                        ? t(`perm.${p.key.replace(".", "_")}`)
                        : p.label,
                    )}
                  onSelectAll={() =>
                    setChecked(
                      (cur) => new Set([...cur, ...inModule.map((p) => p.key)]),
                    )
                  }
                  onClear={() =>
                    setChecked(
                      (cur) =>
                        new Set(
                          [...cur].filter(
                            (k) => !inModule.some((p) => p.key === k),
                          ),
                        ),
                    )
                  }
                  showSelectAll={!fixed && inModule.length > 1}
                  collapsible
                  defaultOpen={false}
                >
                  <div className="mt-2 grid gap-2 md:grid-cols-2">
                    {permissions
                      .filter((p) => p.module === m)
                      .map((p) => {
                        const on =
                          selected.key === "super_admin" || checked.has(p.key);
                        return (
                          <label
                            key={p.key}
                            className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:disabled]:cursor-not-allowed"
                          >
                            <input
                              type="checkbox"
                              className="mt-1 size-5 accent-[var(--primary)]"
                              checked={on}
                              disabled={fixed}
                              onChange={() => toggle(p.key)}
                            />
                            <span>
                              <span className="flex items-center gap-1.5 font-medium">
                                {t.has(`perm.${p.key.replace(".", "_")}`)
                                  ? t(`perm.${p.key.replace(".", "_")}`)
                                  : p.label}
                                {p.is_sensitive ? (
                                  <ShieldAlert
                                    className="size-4 text-warning"
                                    aria-label={t("sensitive")}
                                  />
                                ) : null}
                              </span>
                              {p.description ? (
                                <span className="block text-sm text-muted-foreground">
                                  {p.description}
                                </span>
                              ) : null}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </OptionGroup>
              );
            })}
          </div>
          {!fixed ? (
            <div className="sticky bottom-0 mt-5 flex gap-2 border-t bg-card pt-4">
              <Button
                disabled={!dirty}
                loading={pending}
                onClick={async () => {
                  const res = await run(
                    () => setRolePermissionsAction(selected.id, [...checked]),
                    t("permissionsSaved"),
                  );
                  if (res?.ok) router.refresh();
                }}
              >
                {t("savePermissions")}
              </Button>
              <Button
                variant="ghost"
                disabled={!dirty}
                onClick={() => setChecked(new Set(selected.permissions))}
              >
                {tc("cancel")}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent closeLabel={tc("close")}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await run(
                () => createRoleAction({ name: newName, description: newDesc }),
                t("roleCreated"),
              );
              if (res?.ok) {
                setCreating(false);
                setNewName("");
                setNewDesc("");
                if (res.data) setSelectedId(res.data.id);
                setChecked(new Set());
                router.refresh();
              }
            }}
          >
            <DialogTitle>{t("newRole")}</DialogTitle>
            <DialogDescription>{t("newRoleHint")}</DialogDescription>
            <div className="mt-4 space-y-4">
              <FormField id="role-name" label={t("roleName")} required>
                {(a) => (
                  <Input
                    {...a}
                    value={newName}
                    minLength={3}
                    maxLength={60}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                )}
              </FormField>
              <FormField
                id="role-desc"
                label={t("roleDescription")}
                optionalLabel={tc("optional")}
              >
                {(a) => (
                  <Input
                    {...a}
                    value={newDesc}
                    maxLength={300}
                    onChange={(e) => setNewDesc(e.target.value)}
                  />
                )}
              </FormField>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setCreating(false)}
              >
                {tc("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={newName.trim().length < 3}
                loading={pending}
              >
                {t("createRole")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent closeLabel={tc("close")}>
          <DialogTitle>
            {t("deleteRoleConfirm", { name: selected?.name ?? "" })}
          </DialogTitle>
          <DialogDescription>
            {t("deleteRoleExplain", { count: selected?.members ?? 0 })}
          </DialogDescription>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={async () => {
                if (!selected) return;
                const res = await run(
                  () => deleteRoleAction(selected.id),
                  t("roleDeleted"),
                );
                if (res?.ok) {
                  setConfirmDelete(false);
                  select(roles[0]?.id);
                  router.refresh();
                }
              }}
            >
              {t("deleteRole")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {dialog}
    </div>
  );
}

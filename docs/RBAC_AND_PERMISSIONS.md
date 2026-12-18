# RBAC & permissions

## Model

- **Permissions** — fixed catalogue (`public.permissions`, seeded). Keys like `requests.publish`. Mirrored for type-safety in `src/lib/auth/permissions.ts`.
- **Roles** — `super_admin`, `admin`, `volunteer` (system, cannot be deleted) + custom roles created by the Super Admin. Seeded examples: Request Manager, Volunteer Coordinator, Communication Manager, Regional Coordinator, Verification Manager.
- **role_permissions** — which permissions each role has.
- **user_roles** — role assignments; optional `scope_district_id` limits a role to one district (regional coordination).
- **user_permissions** — individual exceptions granted by the Super Admin.
- **Super Admin** implicitly has every permission (`is_super_admin()`).
- **Tags never grant permissions.**

Checks:

| Function | Use |
|---|---|
| `has_permission(perm)` | any scope |
| `has_permission_in(perm, district)` | scoped (null-scope grants apply everywhere) |
| `is_staff()` | holds any staff role |
| `my_permissions()` | effective list for UI hints |

All require the user's `account_status = 'active'`. A disabled/archived admin loses every permission immediately.

## Where permissions are enforced

1. **Postgres RLS** on every table (source of truth).
2. **Privileged RPCs** re-check inside the function.
3. **Server code**: `requirePermission('x', { sensitive })` in Server Actions; `requireStaff()` on admin pages.
4. **UI** hides what you can't do — convenience only, never relied upon.

## Escalation protections (tested in `supabase/tests/rbac_security.test.sql`)

- Nobody can change their **own** roles, permissions or account status.
- Only a **Super Admin** can assign/remove staff roles or grant individual permissions (trigger + RLS).
- Users holding `users.approve` can only grant the non-staff `volunteer` role.
- The **last Super Admin** cannot be removed.
- `profiles.account_status`, `engagement_level`, `approved_*`, `archived_*`, `email`, `login_count` cannot be changed by direct UPDATE (column grants + trigger).
- System roles can't be deleted or renamed.
- Every role/permission change is written to `audit_logs` by trigger.
- Signup metadata is never used to derive roles or status — new users are always `pending` with no role.

## Creating the first Super Admin (secure bootstrap)

There is **no public route** for this.

1. The person signs up on the site and confirms their email.
2. A Supabase project owner opens **Dashboard → SQL Editor**, pastes [`supabase/bootstrap_super_admin.sql`](../supabase/bootstrap_super_admin.sql), replaces the email, and runs it.
3. The person logs out and back in.

All further admins are created in-app by that Super Admin: **Admin → Users → (person) → Roles**. Roles can be limited to one district. Custom roles and their permissions are edited in **Admin → Roles & permissions** (Super Admin only).

## Sessions for staff

- Staff must sign in again after **12 hours** (`STAFF_SESSION_MAX_HOURS`), enforced in `proxy.ts` for `/admin`.
- Sensitive permissions (`is_sensitive = true`, e.g. `roles.manage`, `documents.verify`, `messages.bulk`) are marked with a warning icon in the roles matrix. (Until Dec 2026 they also required a password re-check within 15 minutes; that step was removed at the trust's request.)
- Volunteers stay signed in (refresh-token rotation).
- In the UI, `useAdminAction()` runs admin actions with consistent success/error messages.

Sensitive actions currently gated: role/permission changes, staff-role assignment, pausing/archiving accounts, opening/reviewing identity documents.
- Session revocation: `supabase.auth.admin.signOut(userId)` (service role) or disabling the account, which immediately removes all permissions because every check requires `account_status = 'active'`.

## Phase 6 notes

- `analytics.view` — analytics and the engagement report. A role scoped to a district sees only that district's volunteers and requests (`analytics_scope()`); choosing another district is refused.
- `reports.export` — CSV download (every export is written to `audit_logs`). Spreadsheet formulas are neutralised and email addresses are included only with `volunteers.view_contact`.
- `flags.view` / `flags.manage` — now also on the Admin role (brief: "Admins and Super Admins can flag"). Flags never change status or eligibility and are invisible to the flagged person.
- `settings.manage` — engagement thresholds (`/admin/settings`) and "Recalculate now".


> **Dec 2026:** admin actions no longer ask for the password again ("Confirm it's you"). Permissions are still checked on every request and by the database; staff sessions end after 12 hours.

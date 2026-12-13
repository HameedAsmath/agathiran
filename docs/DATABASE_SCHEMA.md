# Database schema

Postgres (Supabase). Migrations in `supabase/migrations/`, applied in filename order:

| Migration | Contents |
|---|---|
| `…0100_foundation` | extensions (pgcrypto, citext, pg_trgm), enums, `set_updated_at()` |
| `…0200_identity_rbac` | districts, profiles, permissions, roles, role_permissions, user_roles, user_permissions, user_status_history, auth helpers, signup trigger, escalation guards, JWT hook |
| `…0300_reference_and_volunteers` | supported_locations, assistance_categories, languages, tags, user_tag_assignments, app_settings, volunteer_profiles (+ locations/districts/categories/languages/availability), uploaded_documents, document_access_logs, onboarding_drafts |
| `…0400_requests` | requests, request_private_details, request_dates, request_requirements, request_interests, request_interest_dates, request_allocations, allocation_history, allocation_withdrawals, external_assignments, request_completion_records, request_status_history, request_share_events, view `request_date_fill` |
| `…0500_communication_engagement` | request_comments, comment_mentions, conversations, conversation_members, messages, admin_announcements, announcement_recipients, notifications, notification_preferences, push_subscriptions, email_delivery_logs, push_delivery_logs, user_login_sessions, user_activity_events, view `user_engagement_summary`, suspicious_user_flags, admin_alerts, poster_templates, generated_posters, audit_logs (+ triggers) |
| `…0600_rls` | RLS enabled on every table, all policies, column grants, `member_directory` view |
| `…0700_rpc_and_storage` | `approve_volunteer`, `set_account_status`, `assign_role`, `remove_role`, `touch_session`, `public_impact_stats`, storage buckets + policies |
| `20261214000100_phase2_user_management` | `save_my_volunteer_profile` (one transaction for profile + all selections), `search_users` (server-side filtering/sorting/pagination; tags AND/OR; phone only with `volunteers.view_contact`), `admin_user_stats`, `set_role_permissions`, `review_document` (+ retention date), upload trigger → verification "pending", view `tag_usage` |
| `20261215000100_phase3_requests` | `save_request` (atomic request + dates + private details + requirements; dates with interest are cancelled, never deleted; private details only written by allowed staff), `request_publish_problems`, `set_request_status` (publish / unpublish / cancel / archive / restore), `duplicate_request`, `find_similar_requests`, `request_open_spots`, `search_public_requests`, table `ai_usage` + `consume_ai_quota` |
| `20261216000100_phase4_volunteer_workflow` | `express_interest` / `withdraw_interest` (per-date), `allocate_volunteer` (row lock on the date → no over-allocation; backups allowed), `cancel_allocation`, `respond_allocation`, `request_withdrawal` (late withdrawals → urgent alert), `decide_withdrawal`, `record_external_assignment` / `cancel_external_assignment`, `confirm_completion` (completed / not completed + reason, no-shows), `suggest_volunteers` (matching score + reliability), `my_assignment_contact`, `refresh_interest_outcomes` (kind "not selected" + reopen), `run_lifecycle` scheduled every 30 min with pg_cron (completion checks, unfilled-soon / low-interest / pending-approval alerts, document retention) |
| `20261217000100_phase5_communication` | `notifications.params` + `dispatched_at`; `mask_contacts` (hides phone numbers/emails); `post_comment` / `edit_comment` (mentions + reply notifications; direct inserts removed); messaging `can_read_conversation`, `start_conversation`, `send_message`, `mark_conversation_read`, `my_conversations` (coordinators' support inbox readable by `messages.send` staff); `audience_ids`, `preview_audience`, `send_announcement` (10-minute duplicate guard), `notify_matching_volunteers`; `queue_assignment_reminders` (cron every 15 min); `private.job_config` + `private.call_dispatcher` (pg_net → `/api/jobs/dispatch`, cron every minute); `mark_notifications_read`; `messages` + `notifications` added to the Realtime publication |
| `20261218000100_phase6_analytics` | activity triggers (allocation accepted/declined, profile updated — max once per 6 h, onboarding completed); `setting_int`; `engagement_snapshot` (internal) + `refresh_engagement_levels` (cron `agathiran-engagement` daily 02:30 IST, or on demand with `settings.manage`; weekly inactive-volunteers alert); `analytics_scope` (districts a scoped viewer may see); `volunteer_engagement_report` (segments, filters, sort, paging; email only with `volunteers.view_contact`); `analytics_overview` (users, requests, volunteering, login vs contribution, 6-month trend, needs-attention list); `flag_user` / `review_flag` (audited; note required to clear or confirm); `my_matching_requests`; `log_export` (audit row per CSV export); Admin role gains `flags.view` + `flags.manage` |

## Core relationships

```
auth.users 1─1 profiles 1─1 volunteer_profiles
profiles 1─N user_roles N─1 roles 1─N role_permissions N─1 permissions
profiles 1─N user_permissions (direct grants)   user_roles/user_permissions may be district-scoped
profiles N─N supported_locations (volunteer_locations), districts (volunteer_districts),
              assistance_categories (volunteer_categories), languages (volunteer_languages)

requests 1─1 request_private_details      (beneficiary data, staff-only)
requests 1─N request_dates                (each date: subject, language, times, volunteers needed)
requests 1─N request_interests 1─N request_interest_dates N─1 request_dates
request_dates 1─N request_allocations     (per volunteer per date; history in allocation_history)
request_allocations 1─N allocation_withdrawals
request_dates 1─N external_assignments    (not counted as allocations)
requests 1─N request_completion_records, request_status_history, request_comments
```

## Multi-date requests

A 5-day SSLC scribe requirement = **one** `requests` row + **five** `request_dates`. Shared information (exam name, place, rules, what to bring, private contact) is entered once on `requests`. Each `request_dates` row holds only what differs: `on_date`, `subject`, `writing_language`, times, `volunteers_needed` (null = use the request default). Volunteers pick dates when showing interest (`request_interest_dates`); admins allocate per date (`request_allocations.request_date_id`). `requests.first_date/last_date` are kept in sync by trigger for fast filtering.

## Lifecycle

`request_status`: `draft → published → awaiting_completion → completed | not_completed`, plus `cancelled`, `archived`.
Fill state (*accepting / partially filled / fully allocated*) and time state (*upcoming / in progress / past*) are **derived** (view `request_date_fill` + dates), so they can never drift out of sync. A request only moves to `awaiting_completion` after its last date passes (scheduled job, Phase 4) — never just because it was allocated. Status changes are only possible via privileged functions (`guard_request_status` trigger) and are recorded in `request_status_history`.

## Integrity & safety rules in the schema

- `request_interests (request_id, volunteer_id)` unique → no duplicate interest.
- Partial unique index on `request_allocations (request_date_id, volunteer_id)` for live statuses → no double allocation of one volunteer to the same date. Over-allocation is prevented in the allocation RPC with `SELECT … FOR UPDATE` on the date row (Phase 4).
- `notifications (user_id, dedupe_key)` unique → no duplicate notifications.
- `admin_alerts (dedupe_key)` unique while open → no duplicate alerts.
- `admin_announcements.idempotency_key` unique → a double-click can't send a bulk message twice.
- `audit_logs` is append-only (trigger blocks UPDATE/DELETE).
- Soft deletion (`deleted_at`) on requests, tags, roles, documents, comments, messages; history tables are never deleted.
- `uploaded_documents` restricts MIME types and size (≤ 5 MB) at the DB level too.
- JSONB is used only for genuinely free-form data (poster config, onboarding draft, audit snapshots, saved audience filters) — never for core relational data.

## Regenerating types

```bash
pnpm db:types
```

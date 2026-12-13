-- =====================================================================
-- Agathiran Trust — 0100 Foundation
-- Extensions, enums, shared helper functions.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------

-- Account lifecycle (who may use the platform). Separate from engagement level and
-- from suspicious flags — those are tracked elsewhere and never change this automatically.
create type public.account_status as enum (
  'pending',      -- signed up, awaiting coordinator approval
  'active',       -- approved
  'disabled',     -- temporarily blocked by an admin
  'archived'      -- inactive volunteer archived; history retained, can be restored
);

create type public.engagement_level as enum (
  'new', 'active', 'engaged', 'low_engagement', 'inactive', 'archived'
);

create type public.verification_status as enum (
  'unverified', 'pending', 'verified', 'rejected_document'  -- document needs re-upload (never shown as "rejected" to volunteer)
);

create type public.request_status as enum (
  'draft',
  'published',            -- visible; fill state (open / partial / full) is derived from allocations
  'awaiting_completion',  -- scheduled dates have passed; admin must confirm outcome
  'completed',            -- completed successfully
  'not_completed',        -- closed without completion (reason recorded)
  'cancelled',
  'archived'
);

create type public.request_date_status as enum (
  'scheduled', 'cancelled', 'completed', 'not_completed'
);

create type public.urgency_level as enum ('normal', 'high', 'urgent');

create type public.interest_status as enum (
  'interested',     -- volunteer offered to help
  'withdrawn',      -- volunteer withdrew before allocation
  'allocated',      -- at least one date allocated
  'not_selected'    -- someone else was arranged — shown to volunteer with a kind message, never "rejected"
);

create type public.allocation_status as enum (
  'proposed',               -- admin allocated, waiting for volunteer to accept
  'accepted',               -- volunteer accepted
  'declined',               -- volunteer declined the allocation
  'withdrawal_requested',   -- volunteer asked to withdraw after accepting
  'withdrawn',              -- withdrawal approved
  'cancelled_by_admin',
  'completed',
  'no_show'
);

create type public.notification_channel as enum ('in_app', 'email', 'push');

create type public.delivery_status as enum (
  'queued', 'accepted', 'delivered', 'opened', 'bounced', 'failed', 'complained', 'skipped'
);

create type public.flag_status as enum ('open', 'under_review', 'cleared', 'confirmed');

create type public.alert_severity as enum ('info', 'warning', 'urgent');

create type public.document_kind as enum ('address_proof', 'id_proof', 'request_attachment', 'other');

create type public.conversation_kind as enum ('direct', 'request', 'support');

-- ---------------------------------------------------------------------
-- Helper: keep updated_at current
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

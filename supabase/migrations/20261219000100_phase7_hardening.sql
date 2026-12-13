-- =====================================================================
-- Phase 7 — Hardening
--   * Per-user rate limits enforced by triggers (cover every path: Server
--     Actions, RPCs and direct PostgREST calls alike)
--   * Missing indexes found during the performance review
-- =====================================================================

create table if not exists private.rate_limits (
  bucket       text not null,
  user_id      uuid not null,
  window_start timestamptz not null,
  hits         int not null default 0,
  primary key (bucket, user_id, window_start)
);
revoke all on private.rate_limits from public, anon, authenticated;

-- Count one hit for the current user; raise `rate_limited` (errcode RL429) past the limit.
-- Service-role / scheduled jobs (no auth.uid()) are never limited.
create or replace function public.enforce_rate_limit(p_bucket text, p_max int, p_window_seconds int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_window timestamptz;
  v_hits int;
begin
  if v_uid is null or public.is_super_admin(v_uid) then
    return;
  end if;
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into private.rate_limits (bucket, user_id, window_start, hits)
  values (p_bucket, v_uid, v_window, 1)
  on conflict (bucket, user_id, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into v_hits;
  if v_hits > p_max then
    raise exception 'rate_limited' using errcode = 'RL429', hint = p_bucket;
  end if;
end;
$$;
revoke execute on function public.enforce_rate_limit(text, int, int) from public, anon, authenticated;

-- Generic trigger: TG_ARGV = bucket, max, window seconds.
create or replace function public.rate_limit_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.enforce_rate_limit(tg_argv[0], tg_argv[1]::int, tg_argv[2]::int);
  return new;
end;
$$;
revoke execute on function public.rate_limit_trigger() from public, anon, authenticated;

-- Limits are generous for real people and stop scripts / runaway clients.
drop trigger if exists rl_comments on public.request_comments;
create trigger rl_comments before insert on public.request_comments
  for each row execute function public.rate_limit_trigger('comment', '20', '600');          -- 20 per 10 min

drop trigger if exists rl_messages on public.messages;
create trigger rl_messages before insert on public.messages
  for each row execute function public.rate_limit_trigger('message', '60', '600');          -- 60 per 10 min

drop trigger if exists rl_conversations on public.conversations;
create trigger rl_conversations before insert on public.conversations
  for each row execute function public.rate_limit_trigger('conversation', '10', '3600');    -- 10 per hour

drop trigger if exists rl_interests on public.request_interests;
create trigger rl_interests before insert or update on public.request_interests
  for each row when (new.volunteer_id = auth.uid())
  execute function public.rate_limit_trigger('interest', '40', '3600');                     -- 40 per hour

drop trigger if exists rl_flags on public.suspicious_user_flags;
create trigger rl_flags before insert on public.suspicious_user_flags
  for each row execute function public.rate_limit_trigger('flag', '30', '3600');

drop trigger if exists rl_push_subscriptions on public.push_subscriptions;
create trigger rl_push_subscriptions before insert on public.push_subscriptions
  for each row execute function public.rate_limit_trigger('push_subscribe', '10', '3600');

drop trigger if exists rl_activity on public.user_activity_events;
create trigger rl_activity before insert on public.user_activity_events
  for each row execute function public.rate_limit_trigger('activity', '400', '3600');

drop trigger if exists rl_shares on public.request_share_events;
create trigger rl_shares before insert on public.request_share_events
  for each row execute function public.rate_limit_trigger('share', '60', '3600');

drop trigger if exists rl_audit_exports on public.audit_logs;
create trigger rl_audit_exports before insert on public.audit_logs
  for each row when (new.action like 'export.%')
  execute function public.rate_limit_trigger('export', '20', '3600');

-- Housekeeping: keep two days of counters.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'agathiran-rate-limit-cleanup') then
    perform cron.unschedule('agathiran-rate-limit-cleanup');
  end if;
  perform cron.schedule('agathiran-rate-limit-cleanup', '17 3 * * *',
    $job$delete from private.rate_limits where window_start < now() - interval '2 days'$job$);
end;
$$;

-- ---------------------------------------------------------------------
-- Indexes from the performance review
-- ---------------------------------------------------------------------
create index if not exists requests_created_by_idx on public.requests (created_by);
create index if not exists request_share_events_request_idx on public.request_share_events (request_id, created_at);
create index if not exists suspicious_user_flags_status_idx on public.suspicious_user_flags (status, flagged_at desc);
create index if not exists request_completion_records_confirmed_idx on public.request_completion_records (confirmed_at);

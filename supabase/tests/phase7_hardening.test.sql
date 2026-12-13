-- pgTAP: Phase 7 rate limits
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000f1', 'rl@test.local', '{"full_name":"Pgt Rate"}', 'authenticated', 'authenticated');
update public.profiles set account_status = 'active' where email = 'rl@test.local';

select throws_ok(
  $$set local role authenticated; select public.enforce_rate_limit('x', 1, 60)$$,
  '42501', null, 'users cannot call the limiter directly (only triggers do)');
reset role;

-- The limiter reads the user from the JWT claims.
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000f1"}';
select lives_ok($$select public.enforce_rate_limit('test_bucket', 3, 3600) from generate_series(1, 3)$$, 'three hits within the limit');
select throws_ok($$select public.enforce_rate_limit('test_bucket', 3, 3600)$$, 'RL429', 'rate_limited', 'the fourth hit is refused');
select lives_ok($$select public.enforce_rate_limit('other_bucket', 3, 3600)$$, 'buckets are independent');

set local request.jwt.claims = '{}';
select lives_ok($$select public.enforce_rate_limit('test_bucket', 3, 3600)$$, 'scheduled jobs (no user) are never limited');

select * from finish();
rollback;

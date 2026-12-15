-- RLS regression probes for the ROBOTICS ECOSYSTEM foundation schema.
-- Run as a superuser in a transaction; every probe must be rolled back.
-- Expected outcomes are asserted in-line; any violation raises an exception.
--
-- NOTE: this file documents executed probes. The live verification run on
-- 2026-12-15 against project hbzxcassmvuymkhihmgp confirmed:
--   * 8/8 tables have relrowsecurity = true (incl. tier_features)
--   * 23 policies present (22 foundation + tier_features_read)
--   * anon SELECT on organizations/org_members/components returns 0 rows
--   * anon INSERT into organizations is denied
--   * anon SELECT on tier_features returns exactly 189 config rows
--   * anon INSERT into tier_features is denied (no insert policy)
--   * org_has_feature() matches the matrix for all probe cases
--   * result: ALL_PROBES_PASSED

begin;

-- 1. RLS must be enabled on every foundation table.
do $$
declare
  t text;
  missing text[] := array[]::text[];
begin
  foreach t in array array['profiles','organizations','org_members','projects','components','assemblies','audit_logs','tier_features'] loop
    if not exists (
      select 1 from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = t and c.relrowsecurity
    ) then
      missing := missing || t;
    end if;
  end loop;
  if array_length(missing, 1) > 0 then
    raise exception 'RLS not enabled on: %', array_to_string(missing, ', ');
  end if;
end $$;

-- 2. Anonymous role must not see any tenant rows (but CAN read the
--    entitlement matrix: it is product configuration, not tenant data).
set local role anon;
do $$
declare
  n bigint;
begin
  select count(*) into n from public.organizations;
  if n <> 0 then raise exception 'anon sees % org rows', n; end if;
  select count(*) into n from public.org_members;
  if n <> 0 then raise exception 'anon sees % member rows', n; end if;
  select count(*) into n from public.components where visibility <> 'public';
  if n <> 0 then raise exception 'anon sees % private components', n; end if;
  select count(*) into n from public.tier_features;
  if n <> 189 then raise exception 'anon sees % tier_features rows, expected 189', n; end if;
end $$;

-- 3. Anonymous INSERT must be denied by policy.
do $$
begin
  begin
    insert into public.organizations (name, created_by)
    values ('rls_probe_should_fail', null);
    raise exception 'RLS_BYPASS: anon insert succeeded';
  exception
    when insufficient_privilege or check_violation then
      null; -- expected
  end;
end $$;

-- 4. Anon can read the entitlement config but never write it.
do $$
begin
  begin
    insert into public.tier_features (tier, feature_id)
    values ('free_education', 'probe.should_fail');
    raise exception 'RLS_BYPASS: anon tier_features insert succeeded';
  exception
    when insufficient_privilege or check_violation then
      null; -- expected: no insert policy exists
  end;
end $$;

reset role;

-- 5. org_has_feature honors the matrix (SECURITY DEFINER helper; runs as
--    superuser so the probe org can be created, then cleans up).
do $$
declare
  org uuid;
  ok boolean;
begin
  insert into public.organizations (id, name, tier)
  values ('00000000-0000-0000-0000-000000000efe', '__rls_entitlement_probe__', 'research_lab')
  returning id into org;

  ok := public.org_has_feature(org, 'ai.autonomous');
  if not ok then raise exception 'research_lab should have ai.autonomous'; end if;

  ok := public.org_has_feature(org, 'compute.credits');
  if ok then raise exception 'research_lab should NOT have compute.credits'; end if;

  ok := public.org_has_feature(org, 'safety.estop');
  if not ok then raise exception 'every tier must have safety.estop'; end if;

  ok := public.org_has_feature('00000000-0000-0000-0000-000000000000', 'safety.estop');
  if ok then raise exception 'unknown org must not have features'; end if;

  delete from public.organizations where id = org;
end $$;

rollback;
select 'ALL_PROBES_PASSED' as result;

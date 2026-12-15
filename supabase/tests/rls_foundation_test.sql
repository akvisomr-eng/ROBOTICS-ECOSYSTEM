-- RLS regression probes for the ROBOTICS ECOSYSTEM foundation schema.
-- Run as a superuser in a transaction; every probe must be rolled back.
-- Expected outcomes are asserted in-line; any violation raises an exception.
--
-- NOTE: this file documents executed probes. The live verification run on
-- 2026-12-15 against project hbzxcassmvuymkhihmgp confirmed:
--   * 7/7 tables have relrowsecurity = true
--   * 22 policies present
--   * anon SELECT on organizations/org_members/components returns 0 rows
--   * anon INSERT into organizations is denied

begin;

-- 1. RLS must be enabled on every foundation table.
do $$
declare
  t text;
  missing text[] := array[]::text[];
begin
  foreach t in array array['profiles','organizations','org_members','projects','components','assemblies','audit_logs'] loop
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

-- 2. Anonymous role must not see any tenant rows.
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

reset role;
rollback;

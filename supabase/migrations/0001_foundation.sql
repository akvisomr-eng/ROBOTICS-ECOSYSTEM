-- ROBOTICS ECOSYSTEM — Phase 1: identity, organizations, projects, audit.
-- Order matters: tables → helper functions (validated against tables) → RLS policies.

-- ===========================================================================
-- PART 1: tables
-- ===========================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  platform_role text not null default 'individual'
    check (platform_role in (
      'guest', 'student', 'individual', 'teacher', 'institution_admin',
      'engineer', 'researcher', 'developer', 'industry_user',
      'enterprise_admin', 'platform_admin'
    )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier text not null default 'free_education'
    check (tier in (
      'free_education', 'individual_pro', 'professional', 'institution',
      'research_lab', 'enterprise', 'developer_api', 'compute_credits'
    )),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);
alter table public.organizations enable row level security;

create table if not exists public.org_members (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'individual'
    check (role in (
      'guest', 'student', 'individual', 'teacher', 'institution_admin',
      'engineer', 'researcher', 'developer', 'industry_user',
      'enterprise_admin', 'platform_admin'
    )),
  granted_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
alter table public.org_members enable row level security;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  product_line text not null default 'ecosystem_portal'
    check (product_line in ('edu_simulator', 'advanced_rnd_lab', 'ecosystem_portal')),
  created_by uuid references auth.users (id),
  revision int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.projects enable row level security;

create table if not exists public.components (
  id text primary key,
  name text not null,
  manufacturer text not null,
  part_number text not null,
  category text not null,
  subcategory text,
  lifecycle_status text not null default 'unknown',
  provenance jsonb not null default '{}'::jsonb,
  electrical jsonb,
  mechanical jsonb,
  metadata jsonb,
  owner_org_id uuid references public.organizations (id) on delete set null,
  visibility text not null default 'private'
    check (visibility in ('private', 'organization', 'public')),
  revision int not null default 1,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.components enable row level security;

create table if not exists public.assemblies (
  id text primary key,
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  robot_type text not null default 'custom',
  revision int not null default 1,
  document jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.assemblies enable row level security;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  actor_user_id uuid references auth.users (id),
  org_id uuid references public.organizations (id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text not null,
  detail jsonb not null default '{}'::jsonb
);
alter table public.audit_logs enable row level security;

-- ===========================================================================
-- PART 2: helper functions (security definer; validated against tables above)
-- ===========================================================================

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from org_members m
    where m.org_id = target_org and m.user_id = auth.uid()
  );
$$;

create or replace function public.org_role(target_org uuid)
returns text
language sql
security definer
set search_path = public
stable
as $$
  select m.role from org_members m
  where m.org_id = target_org and m.user_id = auth.uid()
  limit 1;
$$;

create or replace function public.is_org_admin(target_org uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.org_role(target_org) in ('institution_admin', 'enterprise_admin', 'platform_admin');
$$;

-- ===========================================================================
-- PART 3: RLS policies (reference helper functions)
-- ===========================================================================

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "orgs_select_member" on public.organizations;
create policy "orgs_select_member"
  on public.organizations for select
  using (public.is_org_member(id));

drop policy if exists "orgs_insert_authenticated" on public.organizations;
create policy "orgs_insert_authenticated"
  on public.organizations for insert
  with check (auth.uid() is not null and created_by = auth.uid());

drop policy if exists "orgs_update_admin" on public.organizations;
create policy "orgs_update_admin"
  on public.organizations for update
  using (public.is_org_admin(id));

drop policy if exists "members_select_visible" on public.org_members;
create policy "members_select_visible"
  on public.org_members for select
  using (public.is_org_member(org_id));

drop policy if exists "members_insert_admin" on public.org_members;
create policy "members_insert_admin"
  on public.org_members for insert
  with check (public.is_org_admin(org_id));

drop policy if exists "members_update_admin" on public.org_members;
create policy "members_update_admin"
  on public.org_members for update
  using (public.is_org_admin(org_id));

drop policy if exists "members_delete_admin_or_self" on public.org_members;
create policy "members_delete_admin_or_self"
  on public.org_members for delete
  using (public.is_org_admin(org_id) or user_id = auth.uid());

drop policy if exists "projects_select_member" on public.projects;
create policy "projects_select_member"
  on public.projects for select
  using (public.is_org_member(org_id));

drop policy if exists "projects_insert_member" on public.projects;
create policy "projects_insert_member"
  on public.projects for insert
  with check (public.is_org_member(org_id) and created_by = auth.uid());

drop policy if exists "projects_update_member" on public.projects;
create policy "projects_update_member"
  on public.projects for update
  using (public.is_org_member(org_id));

drop policy if exists "projects_delete_admin" on public.projects;
create policy "projects_delete_admin"
  on public.projects for delete
  using (public.is_org_admin(org_id));

drop policy if exists "components_select_visible" on public.components;
create policy "components_select_visible"
  on public.components for select
  using (
    visibility = 'public'
    or (visibility = 'organization' and owner_org_id is not null and public.is_org_member(owner_org_id))
    or created_by = auth.uid()
  );

drop policy if exists "components_insert_auth" on public.components;
create policy "components_insert_auth"
  on public.components for insert
  with check (
    auth.uid() is not null
    and created_by = auth.uid()
    and (
      owner_org_id is null
      or (visibility <> 'public' and public.is_org_member(owner_org_id))
    )
  );

drop policy if exists "components_update_owner" on public.components;
create policy "components_update_owner"
  on public.components for update
  using (created_by = auth.uid() or public.is_org_admin(owner_org_id));

drop policy if exists "assemblies_select_member" on public.assemblies;
create policy "assemblies_select_member"
  on public.assemblies for select
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.is_org_member(p.org_id)
  ));

drop policy if exists "assemblies_insert_member" on public.assemblies;
create policy "assemblies_insert_member"
  on public.assemblies for insert
  with check (exists (
    select 1 from public.projects p
    where p.id = project_id and public.is_org_member(p.org_id)
  ));

drop policy if exists "assemblies_update_member" on public.assemblies;
create policy "assemblies_update_member"
  on public.assemblies for update
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.is_org_member(p.org_id)
  ));

drop policy if exists "assemblies_delete_member" on public.assemblies;
create policy "assemblies_delete_member"
  on public.assemblies for delete
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.is_org_member(p.org_id)
  ));

-- Audit logs: append-only (no update/delete policies exist).
drop policy if exists "audit_insert_own" on public.audit_logs;
create policy "audit_insert_own"
  on public.audit_logs for insert
  with check (actor_user_id = auth.uid());

drop policy if exists "audit_select_org" on public.audit_logs;
create policy "audit_select_org"
  on public.audit_logs for select
  using (org_id is not null and public.is_org_member(org_id));

-- ===========================================================================
-- Indexes
-- ===========================================================================

create index if not exists idx_projects_org on public.projects (org_id);
create index if not exists idx_components_category on public.components (category);
create index if not exists idx_components_visibility on public.components (visibility);
create index if not exists idx_assemblies_project on public.assemblies (project_id);
create index if not exists idx_audit_org_at on public.audit_logs (org_id, at desc);

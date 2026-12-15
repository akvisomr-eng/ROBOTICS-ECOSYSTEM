-- 0002_entitlements.sql — tier/feature entitlement matrix + enforcement helper.
-- Mirrors packages/entitlements/src/index.ts (TIER_MATRIX) exactly; regenerate
-- with `node scripts/gen-entitlement-sql.mjs`. The parity test in
-- packages/entitlements/tests/entitlements.test.ts fails on any drift.

create table if not exists public.tier_features (
  tier text not null
    check (tier in (
      'free_education', 'individual_pro', 'professional', 'institution',
      'research_lab', 'enterprise', 'developer_api', 'compute_credits'
    )),
  feature_id text not null,
  primary key (tier, feature_id)
);
alter table public.tier_features enable row level security;

-- The matrix is product configuration, not tenant data: readable by anyone
-- (anon included) so clients can render entitlements honestly. No
-- insert/update/delete policies exist — only the service role can modify it.
drop policy if exists "tier_features_read" on public.tier_features;
create policy "tier_features_read"
  on public.tier_features for select
  using (true);

-- Enforcement helper: does an organization's tier grant a feature?
-- SECURITY DEFINER so RLS policies on other tables can call it without
-- recursing into tier_features policies. Safety features are seeded on
-- every tier, so no special-casing is needed here.
create or replace function public.org_has_feature(target_org uuid, p_feature text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from organizations o
    join tier_features tf on tf.tier = o.tier
    where o.id = target_org
      and tf.feature_id = p_feature
  );
$$;

-- Seed: mirrors TIER_MATRIX (189 grant rows).
insert into public.tier_features (tier, feature_id) values
  ('free_education','safety.estop'),('free_education','safety.validation'),('free_education','safety.audit_log'),('free_education','parts_catalog.view'),
  ('free_education','parts_catalog.contribute'),('free_education','compatibility.check'),('free_education','robot_builder.assemble'),('free_education','robot_builder.bom_export'),
  ('free_education','command_library.l0_l4'),('free_education','telemetry.record'),('free_education','edu.classroom.manage'),('free_education','edu.assessment.grade'),
  ('free_education','simulation.browser'),('free_education','instruments.virtual'),('free_education','knowledge_graph.view'),('free_education','benchmark.center'),
  ('free_education','marketplace.browse'),('individual_pro','safety.estop'),('individual_pro','safety.validation'),('individual_pro','safety.audit_log'),
  ('individual_pro','parts_catalog.view'),('individual_pro','parts_catalog.contribute'),('individual_pro','compatibility.check'),('individual_pro','robot_builder.assemble'),
  ('individual_pro','robot_builder.bom_export'),('individual_pro','command_library.l0_l4'),('individual_pro','telemetry.record'),('individual_pro','edu.classroom.manage'),
  ('individual_pro','edu.assessment.grade'),('individual_pro','simulation.browser'),('individual_pro','instruments.virtual'),('individual_pro','knowledge_graph.view'),
  ('individual_pro','benchmark.center'),('individual_pro','marketplace.browse'),('individual_pro','command_library.l5_l8'),('individual_pro','simulation.native_workers'),
  ('individual_pro','instruments.replay'),('individual_pro','ai.copilot'),('individual_pro','marketplace.publish'),('individual_pro','hardware.gateway'),
  ('professional','safety.estop'),('professional','safety.validation'),('professional','safety.audit_log'),('professional','parts_catalog.view'),
  ('professional','parts_catalog.contribute'),('professional','compatibility.check'),('professional','robot_builder.assemble'),('professional','robot_builder.bom_export'),
  ('professional','command_library.l0_l4'),('professional','telemetry.record'),('professional','edu.classroom.manage'),('professional','edu.assessment.grade'),
  ('professional','simulation.browser'),('professional','instruments.virtual'),('professional','knowledge_graph.view'),('professional','benchmark.center'),
  ('professional','marketplace.browse'),('professional','command_library.l5_l8'),('professional','simulation.native_workers'),('professional','instruments.replay'),
  ('professional','ai.copilot'),('professional','marketplace.publish'),('professional','hardware.gateway'),('professional','instruments.physical'),
  ('professional','digital_twin.manage'),('institution','safety.estop'),('institution','safety.validation'),('institution','safety.audit_log'),
  ('institution','parts_catalog.view'),('institution','parts_catalog.contribute'),('institution','compatibility.check'),('institution','robot_builder.assemble'),
  ('institution','robot_builder.bom_export'),('institution','command_library.l0_l4'),('institution','telemetry.record'),('institution','edu.classroom.manage'),
  ('institution','edu.assessment.grade'),('institution','simulation.browser'),('institution','instruments.virtual'),('institution','knowledge_graph.view'),
  ('institution','benchmark.center'),('institution','marketplace.browse'),('institution','command_library.l5_l8'),('institution','simulation.native_workers'),
  ('institution','instruments.replay'),('institution','ai.copilot'),('institution','marketplace.publish'),('institution','hardware.gateway'),
  ('institution','instruments.physical'),('institution','digital_twin.manage'),('institution','enterprise.multi_org'),('institution','enterprise.audit_export'),
  ('research_lab','safety.estop'),('research_lab','safety.validation'),('research_lab','safety.audit_log'),('research_lab','parts_catalog.view'),
  ('research_lab','parts_catalog.contribute'),('research_lab','compatibility.check'),('research_lab','robot_builder.assemble'),('research_lab','robot_builder.bom_export'),
  ('research_lab','command_library.l0_l4'),('research_lab','telemetry.record'),('research_lab','edu.classroom.manage'),('research_lab','edu.assessment.grade'),
  ('research_lab','simulation.browser'),('research_lab','instruments.virtual'),('research_lab','knowledge_graph.view'),('research_lab','benchmark.center'),
  ('research_lab','marketplace.browse'),('research_lab','command_library.l5_l8'),('research_lab','simulation.native_workers'),('research_lab','instruments.replay'),
  ('research_lab','ai.copilot'),('research_lab','marketplace.publish'),('research_lab','hardware.gateway'),('research_lab','instruments.physical'),
  ('research_lab','digital_twin.manage'),('research_lab','ai.autonomous'),('research_lab','enterprise.audit_export'),('research_lab','simulation.cloud'),
  ('enterprise','safety.estop'),('enterprise','safety.validation'),('enterprise','safety.audit_log'),('enterprise','parts_catalog.view'),
  ('enterprise','parts_catalog.contribute'),('enterprise','compatibility.check'),('enterprise','robot_builder.assemble'),('enterprise','robot_builder.bom_export'),
  ('enterprise','command_library.l0_l4'),('enterprise','telemetry.record'),('enterprise','edu.classroom.manage'),('enterprise','edu.assessment.grade'),
  ('enterprise','command_library.l5_l8'),('enterprise','simulation.browser'),('enterprise','simulation.native_workers'),('enterprise','simulation.cloud'),
  ('enterprise','instruments.virtual'),('enterprise','instruments.physical'),('enterprise','instruments.replay'),('enterprise','ai.copilot'),
  ('enterprise','ai.autonomous'),('enterprise','hardware.gateway'),('enterprise','digital_twin.manage'),('enterprise','marketplace.browse'),
  ('enterprise','marketplace.publish'),('enterprise','knowledge_graph.view'),('enterprise','benchmark.center'),('enterprise','api.access'),
  ('enterprise','enterprise.sso'),('enterprise','enterprise.multi_org'),('enterprise','enterprise.audit_export'),('developer_api','safety.estop'),
  ('developer_api','safety.validation'),('developer_api','safety.audit_log'),('developer_api','parts_catalog.view'),('developer_api','compatibility.check'),
  ('developer_api','command_library.l0_l4'),('developer_api','command_library.l5_l8'),('developer_api','api.access'),('developer_api','simulation.native_workers'),
  ('developer_api','benchmark.center'),('developer_api','knowledge_graph.view'),('compute_credits','safety.estop'),('compute_credits','safety.validation'),
  ('compute_credits','safety.audit_log'),('compute_credits','parts_catalog.view'),('compute_credits','parts_catalog.contribute'),('compute_credits','compatibility.check'),
  ('compute_credits','robot_builder.assemble'),('compute_credits','robot_builder.bom_export'),('compute_credits','command_library.l0_l4'),('compute_credits','telemetry.record'),
  ('compute_credits','edu.classroom.manage'),('compute_credits','edu.assessment.grade'),('compute_credits','simulation.browser'),('compute_credits','instruments.virtual'),
  ('compute_credits','knowledge_graph.view'),('compute_credits','benchmark.center'),('compute_credits','marketplace.browse'),('compute_credits','command_library.l5_l8'),
  ('compute_credits','simulation.native_workers'),('compute_credits','instruments.replay'),('compute_credits','ai.copilot'),('compute_credits','marketplace.publish'),
  ('compute_credits','hardware.gateway'),('compute_credits','simulation.cloud'),('compute_credits','instruments.physical'),('compute_credits','digital_twin.manage'),
  ('compute_credits','compute.credits')
on conflict do nothing;

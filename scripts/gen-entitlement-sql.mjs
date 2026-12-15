#!/usr/bin/env node
/**
 * Generates supabase/migrations/0002_entitlements.sql from the TypeScript
 * TIER_MATRIX so the SQL seed can never drift from the source of truth.
 * The reverse direction is enforced by packages/entitlements parity test.
 */
import { writeFileSync } from "node:fs";

const { TIER_MATRIX, ALL_TIERS } = await import("../packages/entitlements/src/index.ts");

const pairs = [];
for (const tier of ALL_TIERS) {
  for (const f of TIER_MATRIX[tier]) pairs.push(`('${tier}','${f}')`);
}
const lines = [];
for (let i = 0; i < pairs.length; i += 4) {
  const chunk = pairs.slice(i, i + 4);
  const isLast = i + 4 >= pairs.length;
  lines.push("  " + chunk.join(",") + (isLast ? "" : ","));
}
const values = lines.join("\n");

const sql = `-- 0002_entitlements.sql — tier/feature entitlement matrix + enforcement helper.
-- Mirrors packages/entitlements/src/index.ts (TIER_MATRIX) exactly; regenerate
-- with \`node scripts/gen-entitlement-sql.mjs\`. The parity test in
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

-- Seed: mirrors TIER_MATRIX (${pairs.length} grant rows).
insert into public.tier_features (tier, feature_id) values
${values}
on conflict do nothing;
`;

writeFileSync(new URL("../supabase/migrations/0002_entitlements.sql", import.meta.url), sql);
console.log(`written: ${pairs.length} grant rows, ${sql.length} bytes`);

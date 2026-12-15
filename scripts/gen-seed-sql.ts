/**
 * Regenerates supabase/seed/seed_components.sql from the TypeScript seed
 * (single source of truth: packages/parts-catalog/src/index.ts).
 *
 * Run: npx vite-node --config vitest.config.ts scripts/gen-seed-sql.ts
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { SEED_COMPONENTS } from "@robotics/parts-catalog";

function j(v: unknown): string {
  return JSON.stringify(v);
}

function q(s: string): string {
  return s.replace(/'/g, "''");
}

const rows = SEED_COMPONENTS.map((c) => {
  const electrical = c.electrical ? j(c.electrical) : null;
  const mechanical = c.mechanical ? j(c.mechanical) : null;
  const prov = j(c.provenance);
  const meta: Record<string, unknown> = {};
  if (c.metadata.datasheetUrl) meta.datasheetUrl = c.metadata.datasheetUrl;
  if (c.metadata.license) meta.license = c.metadata.license;
  const metaSql = j(meta);
  const electricalSql = electrical === null ? "null" : `'${q(electrical)}'`;
  const mechanicalSql = mechanical === null ? "null" : `'${q(mechanical)}'`;
  return [
    `('rc:comp:${c.id.replace("rc:comp:", "")}', '${q(c.name)}', '${q(c.metadata.manufacturer)}', '${q(c.metadata.manufacturerPartNumber)}',`,
    ` '${c.metadata.category}', ${c.metadata.subcategory ? `'${q(c.metadata.subcategory)}'` : "null"}, '${c.metadata.lifecycleStatus}',`,
    ` '${q(prov)}',`,
    ` ${electricalSql},`,
    ` ${mechanicalSql},`,
    ` '${q(metaSql)}',`,
    ` 'public', 1)`,
  ].join("\n");
});

const header = `-- Seed: public component rows generated from packages/parts-catalog/src/index.ts.
-- DO NOT EDIT BY HAND: run \`npx vite-node --config vitest.config.ts scripts/gen-seed-sql.ts\`
-- Provenance mirrors the TypeScript seed so the catalog and DB agree.
-- Idempotent: conflict-target updates keep re-seeding safe.
-- Component count: ${SEED_COMPONENTS.length}

insert into public.components
  (id, name, manufacturer, part_number, category, subcategory, lifecycle_status,
   provenance, electrical, mechanical, metadata, visibility, revision)
values
`;

const updateCols = [
  "name",
  "manufacturer",
  "part_number",
  "category",
  "subcategory",
  "lifecycle_status",
  "provenance",
  "electrical",
  "mechanical",
  "metadata",
  "visibility",
  "revision",
];
const conflict = `\non conflict (id) do update set\n  ${updateCols.map((col) => `${col} = excluded.${col}`).join(",\n  ")};\n`;

const out = header + rows.join(",\n\n") + conflict;
const target = path.resolve(__dirname, "../supabase/seed/seed_components.sql");
writeFileSync(target, out);
console.log(`wrote ${target} (${SEED_COMPONENTS.length} components)`);

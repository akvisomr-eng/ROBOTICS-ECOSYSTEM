# Implementation Roadmap

Phases map to the master specification (§24). Status vocabulary:
`Planned · In Development · Implemented · Tested · Verified · Production Ready`.
Nothing is marked complete without evidence.

## Phase 0 — Audit & feasibility — **Verified** (2026-12-15)

- Repository audited: empty at `085a796` (README only).
- Toolchain baseline: Node 22, npm 10, TypeScript 5.7, Vitest 2, Next.js 15.
- Supabase project `hbzxcassmvuymkhihmgp` (ap-northeast-1, Postgres 17) healthy.
- ADRs 001–003 recorded (monorepo, provenance, safety gates).

## Phase 1 — Ecosystem foundation — **Tested**

- ✅ Shared identity/permission types (`@robotics/shared-types`).
- ✅ Supabase migration `0001_foundation`: profiles, organizations,
  org_members, projects, components, assemblies, audit_logs.
- ✅ RLS enabled on all 8 tables; 23 policies verified live; anon access
  probe returned 0 tenant rows and denied inserts (see `supabase/tests/`).
- ✅ Audit log append-only (no update/delete policies).
- ✅ Supabase Auth integrated (`@robotics/auth`): email/password sign-up and
  sign-in, session persistence, base-path-aware header + auth pages in both
  apps; auth config re-pointed to the live origin (site_url + callback
  allow-list). Sign-ups use auto-confirm until an SMTP provider is
  configured (open follow-up, Phase 2).
- ✅ **Live deployment (2026-12-15)**: Edge Function `site` serves the static
  export at <https://hbzxcassmvuymkhihmgp.supabase.co/functions/v1/site/> —
  verified via live fetches (portal, EDU parts `?q=`, R&D compatibility `?a=&b=`,
  auth pages, CSS asset). GitHub Pages stays as a manual fallback (the
  connected GitHub token cannot enable Pages: 403).
- ✅ **Entitlements/tiers enforcement (2026-12-15)**: `@robotics/entitlements`
  engine (32 features × 8 tiers, traceable decisions, safety ungated,
  fail-closed on unknown features, autonomous-mode role gate) + DB mirror
  `tier_features` (189 rows, RLS, anon read-only) + `org_has_feature()`
  SECURITY DEFINER helper. Parity test fails on TS↔SQL drift; live probes
  `ALL_PROBES_PASSED` (matrix counts, anon write denied, helper honors tier).
- ⏳ Entitlements enforcement in product UI (tier badges/upsell surfaces) —
  with first paid-gated feature.

## Phase 2 — Global Parts Universe — **In Development**

- ✅ Component schema with provenance (verified / manufacturer / distributor /
  community / estimated / unknown).
- ✅ In-memory catalog + search + validation (97 seed components — 10 originals + 87 curated expansion across all 30 categories).
- ✅ DB-backed `components` table + seed SQL mirroring TS seed.
- ✅ Compatibility engine: 7 rules, traceable findings, worst-status wins.
- ⏳ Datasheet ingestion, distributor connectors (Mouser API etc.),
  User Component Studio upload pipeline.
- ✅ **Bilingual EN + Bahasa Indonesia (2026-12-15)**: `@robotics/i18n` package
  (defineDict en↔id compile-time parity, interpolation, BCP-47 resolution,
  localStorage-persisted locale picker) + `@robotics/auth` label props +
  both product apps (all pages) translated; static export prerenders English
  and hydrates the saved/navigator locale client-side.

## Phase 3 — Robot Builder — **In Development**

- ✅ Assembly model (components, joints, nets) + validation
  (dangling joints/nets, duplicates, floating parts, joint limits).
- ✅ Automatic BOM from assembly data; honest null totals; CSV export.
- ⏳ 3D viewport, drag-and-drop, snap-to-connector, cable routing,
  exploded view, collaborative editing (needs geometry engine).

## Phase 4 — Command Library & AI Copilot — **In Development**

- ✅ 9 templates spanning L0–L8 with safety constraints and test cases.
- ✅ Natural-language compiler → inspectable steps; safety bypass refused;
  out-of-range parameters rejected; deployment gated.
- ✅ `@robotics/ai-copilot` (2026-12-15): 8 modes — teach, design, build,
  code, debug, test, research, autonomous — each routed to a real engine
  (compatibility, builder/BOM, NL compiler, validation, entitlements,
  safety-engine) with provenance-tagged curated knowledge; every response
  declares inputs + assumptions + confidence (derived | insufficient_data);
  autonomous mode is double-gated (entitlement `ai.autonomous` +
  `safety-engine.run_autonomous_engineering`) and **plan-only** — execution
  always blocked in this build. Live at `/lab/copilot/`.
- ⚠️ Spec discrepancy: the spec mandates 9 copilot modes; the repository
  evidences 7 named modes + autonomous (8 total). The 9th mode name does not
  appear anywhere in code or history — shipped 8 and recorded the gap rather
  than inventing a mode.
- ⏳ RAG over the knowledge graph (knowledge-graph phase), LLM-backed
  generation (requires explicit owner approval: provider + cost + alternatives).

## Phase 5 — Simulation & Real-Time Lab — **In Development**

- ✅ `@robotics/telemetry-engine`: channels, stats, dropped-sample detection,
  origin tracking, CSV export with provenance columns.
- ✅ **Photorealistic 3D simulation bench (2026-12-15)**: the R&D Lab's
  Simulation workspace renders the reference build as an interactive
  Three.js scene (PBR materials, ACES tone mapping, PCFSoft shadows,
  RoomEnvironment reflections, orbit + preset views + auto-rotate), with
  an SVG wireframe fallback when WebGL is unavailable. Fully simulated,
  labeled as such — no CAD, no physics, no measured data.
- ✅ `@robotics/simulation-orchestrator` (2026-12-15): 8 engine adapters
  behind one interface (reference/rapier/mujoco/gazebo/webots/drake/
  isaac_sim/physx); task-based selection with traceable score factors;
  honest availability — unwired engines refuse (`EngineUnavailableError`)
  instead of fabricating runs; timing classes declared per adapter
  (browser = soft real-time only, never hard real-time). Built-in reference
  integrator (semi-implicit Euler, deterministic, diverge-guarded) verified
  against analytic solutions. Live UI: R&D Lab → Simulation workspace.
- ⏳ Native worker processes for MuJoCo/Gazebo/Drake adapters, Rapier WASM
  binding, instrument implementations, WebSocket streaming (no DB polling).

## Phase 6 — Robotics EDU Simulator — **In Development**

- ✅ App shell with distinct identity (`apps/edu-simulator`).
- ✅ Dashboard, curriculum matrix L0–L8, Parts Lab, Command Lab.
- ✅ **AI Companion (2026-12-15)**: multi-agent console — mentor / analyst /
  reviewer / progress — with browser-local profile storage, optional
  speech output, and a full studio page (`/companion`) in the EDU app; also
  available as a floating widget in the R&D Lab. Fully deterministic; no LLM.
- ⏳ LMS: classrooms, assignments, exams, rubrics, portfolios, AI tutor.

## Phase 7 — Advanced R&D Lab — **In Development**

- ✅ App shell with distinct identity (`apps/advanced-rnd-lab`).
- ✅ Compatibility workspace, Assembly & BOM workspace.
- ⏳ CAD/CAE integration, physics analysis, research workflows, benchmarking.

## Phase 8 — Physical Hardware — **Planned**

- ✅ Safety engine contract for device authorization + approval gates.
- ⏳ Hardware Gateway (discovery, drivers, firmware toolchain, OTA, rollback).

## Phase 9 — Physical AI — **Planned**

- ⏳ VLA/RL/sim-to-real adapters, model registry, datasets.

## Phase 10 — Marketplace & Enterprise — **Planned**

- ⏳ Multi-tenancy enforcement UI, SSO, quotas, marketplace.

## Phase 11 — Global Expansion — **Planned**

- ⏳ i18n, partner integrations, additional robot domains.

## CI/CD

- ✅ GitHub Actions: typecheck + unit tests + both app builds + migration
  sanity gate (every migration must enable RLS).

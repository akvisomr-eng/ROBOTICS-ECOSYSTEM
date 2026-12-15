# Quality Gates — Acceptance Test Status

Spec §25. Status values: Planned · In Development · Implemented · Tested ·
Verified · Production Ready. Evidence column is mandatory.

| # | Acceptance criterion | Status | Evidence |
|---|---|---|---|
| 1 | Both products operate independently | **Verified** | Live: `/functions/v1/site/edu/` and `/functions/v1/site/lab/` serve distinct apps (fetch-verified 2026-12-15); separate builds + distinct identity/nav/branding |
| 2 | Shared identity & permission architecture | **Tested** | `shared-types` roles/tiers + Supabase RLS (8 tables, 23 policies, verified live 2026-12-15); shared `@robotics/auth` client + auth pages live on both products; `@robotics/entitlements` matrix (189 grants) mirrored by `tier_features` with drift-failing parity test + `org_has_feature()` live-probed |
| 3 | Component catalog supports real metadata | **Tested** | `parts-catalog` tests (6) incl. required manufacturer/MPN validation |
| 4 | Robot Builder assembles a functional model | **In Development** | Assembly model + validation tested (11 tests); 3D drag-and-drop not yet built |
| 5 | Compatibility checks are traceable | **Tested** | `component-compatibility` tests (7): rule id + inputs + explanation + remediation |
| 6 | BOM from actual assembly data | **Tested** | `robot-builder` tests: quantity aggregation, null totals when unpriced, CSV shape |
| 7 | Mechanical joints work in simulation | **In Development** | Orchestrator + 8 adapters shipped (127 tests) with honest availability; joint-level simulation pending native/WASM engine wiring |
| 8 | Electrical circuits produce validated outputs | **Planned** | Circuit simulation not yet built |
| 9 | Robot moves in 3D viewport via runtime | **Planned** | Viewport not yet built |
| 10 | Joint values reflect runtime state | **Planned** | Depends on #9 |
| 11 | Motor measurements respond to motor state | **Planned** | Depends on simulation runtime |
| 12 | Instruments display actual signals | **Planned** | `telemetry-engine` foundation tested (9 tests); instruments not built |
| 13 | Sensor outputs connected to real models | **Planned** | Phase 5 |
| 14 | Fault injection changes diagnostics | **Planned** | Phase 5 |
| 15 | Data recording stores timestamped readings | **Tested** | `telemetry-engine`: timestamps enforced, out-of-order rejected, CSV export |
| 16 | Experiments can be replayed | **Planned** | Replay not yet built |
| 17 | Hardware gateway detects/authorizes devices | **Planned** | Phase 8 |
| 18 | Firmware compilation on board profiles | **Planned** | Phase 8 |
| 19 | Physical deployment requires authorization | **Tested** | `safety-engine` tests (10): owner + validation + approval gate enforced |
| 20 | Digital twin synchronizes devices | **Planned** | Phase 8/11 |
| 21 | Multi-robot monitoring works | **Planned** | Phase 5 |
| 22 | AI-generated workflows inspectable & validated | **Tested** | NL compiler returns steps + assumptions; safety refusals tested; `@robotics/ai-copilot` (26 tests): 8 modes route to real engines, every answer cites engine/rule/provenance, autonomous mode double-gated (entitlement + safety) and plan-only |
| 23 | RLS & tenant isolation pass tests | **Verified** | Live probes on `hbzxcassmvuymkhihmgp`: RLS on 8/8 tables, anon sees 0 tenant rows (189 config rows by design), anon inserts denied — `ALL_PROBES_PASSED` 2026-12-15 |
| 24 | CI/CD operational | **Tested** | `.github/workflows/ci.yml` (typecheck, tests, app builds, migration gate); Pages deploy workflow kept manual (GitHub token lacks pages scope — 403) |
| 25 | Critical security & safety tests pass | **Tested** | 198/198 unit tests green incl. safety-engine, auth client, edge-function host, entitlements + SQL parity, simulation orchestrator, AI copilot gate chain, AI companion, three.js 3D render + i18n parity (defineDict en↔id) |
| 26 | Documentation matches implemented behavior | **Tested** | Roadmap + ADRs list only what code/DB prove |
| 27 | No critical feature is a nonfunctional placeholder | **Tested** | Every `tested` row has automated tests or live probes behind it |

## Summary

- **Verified:** 2 · **Tested:** 11 · **In Development:** 2 · **Planned:** 12
- No feature is claimed Production Ready in this iteration.
- Live host (2026-12-15): <https://hbzxcassmvuymkhihmgp.supabase.co/functions/v1/site/> —
  Edge Function `site` serving `deploy/site/` from `main`; portal, both
  products (incl. query-string routes), auth pages, and assets fetch-verified.

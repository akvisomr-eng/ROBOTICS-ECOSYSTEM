# ROBOTICS ECOSYSTEM

**Global robotics engineering, physical AI & research platform.**

Two products, one core:

| Product | App | Identity |
|---|---|---|
| **Robotics EDU Simulator** | `apps/edu-simulator` | Learn · Build · Experiment — curriculum L0–L8, parts lab, command lab |
| **Robotics Advanced R&D Lab** | `apps/advanced-rnd-lab` | Design · Simulate · Validate · Deploy — compatibility, assembly & BOM, engineering workspace |

## Live deployment

**Public URL: <https://hbzxcassmvuymkhihmgp.supabase.co/functions/v1/site/>**
(portal → `./edu/` and `./lab/`).

Served by the Supabase Edge Function `site` (`supabase/functions/site/`),
which fetches the static export in [`deploy/site/`](deploy/site/) from this
repository's `main` branch (raw.githubusercontent.com, jsDelivr fallback) —
verified live 2026-12-15 (portal, EDU parts with query, R&D compatibility
with query, auth pages, CSS asset all HTTP 200 with correct asset prefixes).

- Regenerate the payload: `npm run build:site` (builds both apps with
  `NEXT_PUBLIC_BASE_PATH=/functions/v1/site/{edu,lab}` and assembles
  `deploy/site/`), then commit — the function picks up `main` on next request.
- GitHub Pages remains a fallback (`.github/workflows/deploy-pages.yml`,
  manual trigger): enabling Pages via the current GitHub connection fails
  with `403 Resource not accessible by integration`.
- Supabase Auth is configured for this origin (`site_url` + callback
  allow-list); sign-ups use auto-confirm because no SMTP provider is
  configured — see roadmap Phase 2 follow-up.

## Status (honest)

**Foundation: Tested; first public deployment live.** Core engines have
automated tests (198 passing), both apps build and are served at the live URL
above, Supabase schema + RLS verified live. The EDU Simulator ships a
multi-agent AI Companion (mentor/analyst/reviewer/progress, browser-local,
bilingual EN/ID) and the R&D Lab ships a photorealistic 3D render of the
reference build (Three.js, simulated, orbit/presets) plus simulated telemetry
and fault-diagnosis drill. Large parts of the master spec (3D builder,
physics simulation runtime, instruments, hardware gateway, marketplace)
are **not built yet** — see
[`docs/product/roadmap.md`](docs/product/roadmap.md) and
[`docs/engineering/quality-gates.md`](docs/engineering/quality-gates.md).

## Repository layout

```
apps/
  edu-simulator/          EDU product (Next.js 15)
  advanced-rnd-lab/       R&D product (Next.js 15)
packages/
  shared-types/           Domain contracts (roles, components, workflows…)
  ai-companion/           Multi-agent AI companion (mentor/analyst/reviewer/progress)
  ai-copilot/              8-mode explainable engineering copilot (plan-only autonomy)
  i18n/                    Bilingual EN + ID dictionary + locale persistence
  lab-sim/                3D reference-build model, telemetry, fault injection
  robotics-core/          Units, math, domain errors (pure)
  parts-catalog/          Component catalog + provenance + seed data
  component-compatibility/ Traceable compatibility rule engine
  robot-builder/          Assembly validation + BOM generation
  command-library/        Workflow templates L0–L8 + NL compiler (safety-gated)
  telemetry-engine/       Time-series channels, stats, provenance CSV
  safety-engine/          Approval gates, E-stop, audit log
  entitlements/           Tier × feature matrix, traceable decisions
  simulation-orchestrator/ Multi-engine adapters, honest availability
  auth/                   Supabase auth client (sign-up/in, sessions)
supabase/
  migrations/             Schema + RLS (applied to project hbzxcassmvuymkhihmgp)
  seed/                   Component seed SQL (mirrors TS seed)
  tests/                  RLS regression probes
  functions/site/         Edge function serving deploy/site (live host)
deploy/
  site/                   Generated static payload (portal + edu + lab)
docs/
  architecture/           ADR-001 monorepo · ADR-002 provenance · ADR-003 safety
  product/                Roadmap (phases 0–11 with evidence)
  engineering/            Quality gates / acceptance matrix
.github/workflows/        CI: typecheck, tests, app builds, migration gate
```

## Development

```bash
npm ci
npm test              # 198 unit tests across 15 packages + auth + edge function
# (both apps are bilingual EN + Bahasa Indonesia via @robotics/i18n)
npm run typecheck     # strict TS across packages
npm run build:apps    # build both product apps (local, no base path)
npm run build:site    # build + assemble deploy/site (live payload)

npm run dev -w @robotics/app-edu-simulator      # :3001
npm run dev -w @robotics/app-advanced-rnd-lab   # :3002
```

## Engineering principles

1. **Provenance everywhere** — estimated data is never presented as verified
   (ADR-002). Compatibility returns `unknown_not_verified` rather than guessing;
   BOM totals stay `null` when prices are unsourced.
2. **Safety is a gate** — physical actuation requires authenticated owner +
   passed safety validation + human approval; E-stop denies unconditionally;
   NL commands cannot bypass interlocks (ADR-003).
3. **Inspectable automation** — natural-language commands compile to reviewable
   steps with declared assumptions.
4. **Evidence over claims** — every roadmap/gate row cites tests or live probes.

## References

Primary sources for ongoing research: NVIDIA Isaac Sim/Lab/GR00T, MuJoCo,
Gazebo Sim, Hugging Face LeRobot, Gemini Robotics ER, OpenUSD, Mouser Search
API, OPC UA, ISA/IEC 62443, ISO 10218-1/2:2025, ISO 12100, NIST SP 800-82.

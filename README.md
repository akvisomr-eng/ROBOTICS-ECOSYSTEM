# ROBOTICS ECOSYSTEM

**Global robotics engineering, physical AI & research platform.**

Two products, one core:

| Product | App | Identity |
|---|---|---|
| **Robotics EDU Simulator** | `apps/edu-simulator` | Learn · Build · Experiment — curriculum L0–L8, parts lab, command lab |
| **Robotics Advanced R&D Lab** | `apps/advanced-rnd-lab` | Design · Simulate · Validate · Deploy — compatibility, assembly & BOM, engineering workspace |

## Status (honest)

**Foundation: Tested.** Core engines have automated tests (61 passing), both
apps build, Supabase schema + RLS verified live. Large parts of the master
spec (3D builder, simulation runtime, instruments, hardware gateway, AI
copilot, marketplace) are **not built yet** — see
[`docs/product/roadmap.md`](docs/product/roadmap.md) and
[`docs/engineering/quality-gates.md`](docs/engineering/quality-gates.md).

## Repository layout

```
apps/
  edu-simulator/          EDU product (Next.js 15)
  advanced-rnd-lab/       R&D product (Next.js 15)
packages/
  shared-types/           Domain contracts (roles, components, workflows…)
  robotics-core/          Units, math, domain errors (pure)
  parts-catalog/          Component catalog + provenance + seed data
  component-compatibility/ Traceable compatibility rule engine
  robot-builder/          Assembly validation + BOM generation
  command-library/        Workflow templates L0–L8 + NL compiler (safety-gated)
  telemetry-engine/       Time-series channels, stats, provenance CSV
  safety-engine/          Approval gates, E-stop, audit log
supabase/
  migrations/             Schema + RLS (applied to project hbzxcassmvuymkhihmgp)
  seed/                   Component seed SQL (mirrors TS seed)
  tests/                  RLS regression probes
docs/
  architecture/           ADR-001 monorepo · ADR-002 provenance · ADR-003 safety
  product/                Roadmap (phases 0–11 with evidence)
  engineering/            Quality gates / acceptance matrix
.github/workflows/        CI: typecheck, tests, app builds, migration gate
```

## Development

```bash
npm ci
npm test              # 61 unit tests across 7 packages
npm run typecheck     # strict TS across packages
npm run build:apps    # build both product apps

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

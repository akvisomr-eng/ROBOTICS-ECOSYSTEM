# ADR-001: Modular monorepo with npm workspaces

**Status:** Accepted · 2026-12-15

## Context

ROBOTICS ECOSYSTEM must host two independently branded products (EDU Simulator,
Advanced R&D Lab), a portal, consoles, shared engineering engines, workers,
firmware and connectors. The team is small; integration cost dominates.

## Decision

- **npm workspaces** monorepo (Node 22, TypeScript 5.7, Vitest 2).
- `packages/*` hold domain engines as **pure TypeScript** (`main: src/index.ts`),
  no build step for packages — consumers transpile via `transpilePackages`.
- `apps/*` are **Next.js 15** applications, one per product line, each with its
  own identity, navigation and branding. They share packages, never each other.
- Path aliases (`@robotics/*`) map to package sources for typecheck and tests.

## Consequences

- ✅ One `npm ci && npm test && npm run typecheck` gate covers the core.
- ✅ Apps can ship independently (separate build jobs in CI).
- ⚠️ Package sources are compiled by consumers; if a worker (Python/native)
  needs them, we will add explicit build targets later (`tsc -b`).
- ⚠️ npm is slower than pnpm for large installs; acceptable at current scale.

## Alternatives considered

- pnpm + turbo: better caching, but adds toolchain before any product value.
- Separate repos: rejected — cross-package refactors become multi-repo PRs.

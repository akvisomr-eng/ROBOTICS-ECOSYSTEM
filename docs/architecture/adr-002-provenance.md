# ADR-002: Provenance-first data model for parts & measurements

**Status:** Accepted · 2026-12-15

## Context

The spec forbids fabricated specifications, prices, availability or
compatibility claims, and requires distinguishing verified / manufacturer /
distributor / community / estimated / unknown data.

## Decision

Every technical block carries a `ProvenanceStatus`:

- `Component.provenance = { electrical, mechanical, availability }`
- `TelemetrySample.origin = simulated | measured | estimated | replayed`
- `BomLine.provenance` exposes availability provenance per line.

Engine behaviour derived from this:

- Compatibility rules return `unknown_not_verified` when data is insufficient —
  never a guess.
- BOM `totalPrice` is `null` unless *every* line has a sourced price; caveats
  list the missing ones.
- CSV exports keep provenance columns so downstream consumers can filter.

## Consequences

- ✅ Audit-friendly: every verdict shows the inputs used.
- ✅ UI can badge estimated data visibly (implemented in Parts Lab).
- ⚠️ Some reports will read "unknown" more often than a marketing team would
  like — accepted; credibility is a core requirement.

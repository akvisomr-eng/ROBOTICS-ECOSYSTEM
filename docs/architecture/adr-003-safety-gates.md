# ADR-003: Safety engine as a hard gate, not a guideline

**Status:** Accepted · 2026-12-15

## Context

Physical robot control, firmware deployment and autonomous engineering must
require authentication, ownership, safety validation and explicit approval.
Safety interlocks must never be bypassable through software configuration.

## Decision

`@robotics/safety-engine` evaluates every privileged request:

| Action | Requirements |
|---|---|
| `simulate`, `compile_firmware` | authenticated actor (or privileged role) |
| `deploy_firmware`, `actuate_physical` | authenticated **+ device owner + safety validation passed + human approval**; E-stop engagement denies unconditionally |
| `run_autonomous_engineering` | authenticated + human-approved plan |
| `modify_safety_config` | `platform_admin` only |

Every decision emits an `AuditEvent` (allow / deny / require_approval).

The natural-language compiler applies the same policy at parse time: commands
like "bypass safety" or "deploy firmware" compile to **rejected steps with
reasons**, not to executable workflows. Generated workflows always include
`safety.verify_constraints` and `execute.review_required` steps.

## Consequences

- ✅ One enforcement point shared by UI, API and future workers.
- ✅ Tests assert the gate (10 safety tests incl. E-stop and admin checks).
- ⚠️ Real enforcement against hardware additionally requires the Hardware
  Gateway to verify signatures server-side — planned in Phase 8; the engine is
  the client-side contract for that.

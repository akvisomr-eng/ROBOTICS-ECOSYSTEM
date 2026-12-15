/**
 * safety-engine — approval gates, authorization checks, and audit logging
 * for actions that touch physical hardware or bypass normal workflows.
 *
 * Design rules:
 *  - Safety interlocks are never bypassable through software config.
 *  - Physical actuation requires: authenticated owner + explicit approval +
 *    a passed safety validation.
 *  - Every decision is audited.
 */

import type { AuditEvent, PlatformRole } from "@robotics/shared-types";
import { RoboticsError, makeId } from "@robotics/robotics-core";

export type SafetyDecision = "allow" | "deny" | "require_approval";

export interface SafetyRequest {
  action:
    | "simulate"
    | "compile_firmware"
    | "deploy_firmware"
    | "actuate_physical"
    | "modify_safety_config"
    | "run_autonomous_engineering";
  actorUserId: string | null;
  actorRoles: PlatformRole[];
  /** Whether the actor is verified owner/admin of the target device. */
  deviceOwner: boolean;
  /** Result of automated safety validation for this request. */
  safetyValidationPassed: boolean;
  /** Whether a human approval has already been granted for this request. */
  humanApproved: boolean;
  /** Whether an emergency stop is currently engaged. */
  estopEngaged: boolean;
}

export interface SafetyOutcome {
  decision: SafetyDecision;
  reasons: string[];
  audit: AuditEvent;
}

const PRIVILEGED_ROLES: PlatformRole[] = [
  "engineer",
  "industry_user",
  "enterprise_admin",
  "platform_admin",
  "researcher",
  "developer",
];

export class SafetyEngine {
  private readonly auditLog: AuditEvent[] = [];

  evaluate(request: SafetyRequest): SafetyOutcome {
    const reasons: string[] = [];

    // Hard interlock: E-stop engaged blocks all physical actions, no exceptions.
    if (request.estopEngaged && (request.action === "actuate_physical" || request.action === "deploy_firmware")) {
      return this.deny(request, ["Emergency stop is engaged — physical actions blocked."]);
    }

    // Safety config can never be relaxed by ordinary roles.
    if (request.action === "modify_safety_config") {
      if (!request.actorRoles.includes("platform_admin")) {
        return this.deny(request, ["Only platform_admin may modify safety configuration."]);
      }
      return this.allow(request, ["Platform admin modifying safety config."]);
    }

    // Physical actuation & firmware deployment: strictest path.
    if (request.action === "actuate_physical" || request.action === "deploy_firmware") {
      if (!request.actorUserId) {
        return this.deny(request, ["Unauthenticated actors cannot control physical hardware."]);
      }
      if (!request.deviceOwner) {
        return this.deny(request, ["Actor is not an authorized owner of the target device."]);
      }
      if (!request.safetyValidationPassed) {
        return this.deny(request, ["Safety validation did not pass for this request."]);
      }
      if (!request.humanApproved) {
        reasons.push("Physical action requires explicit human approval (approval gate).");
        return this.requireApproval(request, reasons);
      }
      return this.allow(request, ["Authenticated owner + safety validation + human approval."]);
    }

    // Autonomous engineering mode: sandboxed but gated.
    if (request.action === "run_autonomous_engineering") {
      if (!request.actorUserId) {
        return this.deny(request, ["Autonomous engineering requires an authenticated actor."]);
      }
      if (!request.humanApproved) {
        reasons.push("Autonomous engineering runs require human approval of the plan.");
        return this.requireApproval(request, reasons);
      }
      return this.allow(request, ["Approved autonomous plan with audit trail."]);
    }

    // Simulation & compilation: allowed for authenticated or privileged roles.
    if (request.action === "simulate" || request.action === "compile_firmware") {
      if (request.actorUserId || request.actorRoles.some((r) => PRIVILEGED_ROLES.includes(r))) {
        return this.allow(request, ["Non-actuating action in sandbox."]);
      }
      return this.deny(request, ["Guests may not run compute jobs; sign in required."]);
    }

    return this.deny(request, [`Unknown action ${request.action}`]);
  }

  getAuditLog(): readonly AuditEvent[] {
    return this.auditLog;
  }

  private record(request: SafetyRequest, action: string, detail: Record<string, string | number | boolean | null>): AuditEvent {
    const event: AuditEvent = {
      id: makeId("audit"),
      at: new Date().toISOString(),
      actorUserId: request.actorUserId,
      orgId: null,
      action,
      resourceType: "safety_request",
      resourceId: request.action,
      detail,
    };
    this.auditLog.push(event);
    return event;
  }

  private allow(request: SafetyRequest, reasons: string[]): SafetyOutcome {
    return {
      decision: "allow",
      reasons,
      audit: this.record(request, "safety.allow", { action: request.action, reasons: reasons.join(" | ") }),
    };
  }

  private deny(request: SafetyRequest, reasons: string[]): SafetyOutcome {
    return {
      decision: "deny",
      reasons,
      audit: this.record(request, "safety.deny", { action: request.action, reasons: reasons.join(" | ") }),
    };
  }

  private requireApproval(request: SafetyRequest, reasons: string[]): SafetyOutcome {
    return {
      decision: "require_approval",
      reasons,
      audit: this.record(request, "safety.require_approval", { action: request.action, reasons: reasons.join(" | ") }),
    };
  }
}

/** Guard helper: throws when an action is not allowed. */
export function assertAllowed(outcome: SafetyOutcome): void {
  if (outcome.decision === "deny") {
    throw new RoboticsError("SAFETY_DENY", outcome.reasons.join("; "));
  }
}

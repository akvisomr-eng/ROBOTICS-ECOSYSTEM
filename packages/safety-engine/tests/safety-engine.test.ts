import { describe, it, expect } from "vitest";
import { SafetyEngine, assertAllowed } from "@robotics/safety-engine";
import type { SafetyRequest } from "@robotics/safety-engine";
import { RoboticsError } from "@robotics/robotics-core";

const base: SafetyRequest = {
  action: "actuate_physical",
  actorUserId: "user-1",
  actorRoles: ["engineer"],
  deviceOwner: true,
  safetyValidationPassed: true,
  humanApproved: true,
  estopEngaged: false,
};

describe("SafetyEngine", () => {
  it("allows fully authorized physical actuation", () => {
    const engine = new SafetyEngine();
    const out = engine.evaluate(base);
    expect(out.decision).toBe("allow");
    expect(() => assertAllowed(out)).not.toThrow();
  });

  it("blocks unauthenticated physical control", () => {
    const engine = new SafetyEngine();
    const out = engine.evaluate({ ...base, actorUserId: null });
    expect(out.decision).toBe("deny");
    expect(() => assertAllowed(out)).toThrow(RoboticsError);
  });

  it("blocks non-owners", () => {
    const engine = new SafetyEngine();
    expect(engine.evaluate({ ...base, deviceOwner: false }).decision).toBe("deny");
  });

  it("requires human approval when not yet granted", () => {
    const engine = new SafetyEngine();
    const out = engine.evaluate({ ...base, humanApproved: false });
    expect(out.decision).toBe("require_approval");
  });

  it("denies when safety validation failed", () => {
    const engine = new SafetyEngine();
    expect(engine.evaluate({ ...base, safetyValidationPassed: false }).decision).toBe("deny");
  });

  it("E-stop overrides everything for physical actions", () => {
    const engine = new SafetyEngine();
    const out = engine.evaluate({ ...base, estopEngaged: true });
    expect(out.decision).toBe("deny");
    expect(out.reasons[0]).toMatch(/Emergency stop/i);
  });

  it("blocks safety config changes by non-admins", () => {
    const engine = new SafetyEngine();
    const out = engine.evaluate({ ...base, action: "modify_safety_config", actorRoles: ["engineer"] });
    expect(out.decision).toBe("deny");
    const admin = engine.evaluate({ ...base, action: "modify_safety_config", actorRoles: ["platform_admin"] });
    expect(admin.decision).toBe("allow");
  });

  it("gates autonomous engineering behind approval", () => {
    const engine = new SafetyEngine();
    const pending = engine.evaluate({ ...base, action: "run_autonomous_engineering", humanApproved: false });
    expect(pending.decision).toBe("require_approval");
    const approved = engine.evaluate({ ...base, action: "run_autonomous_engineering", humanApproved: true });
    expect(approved.decision).toBe("allow");
  });

  it("denies guest simulation", () => {
    const engine = new SafetyEngine();
    const out = engine.evaluate({
      ...base,
      action: "simulate",
      actorUserId: null,
      actorRoles: ["guest"],
    });
    expect(out.decision).toBe("deny");
  });

  it("writes an audit event for every decision", () => {
    const engine = new SafetyEngine();
    engine.evaluate(base);
    engine.evaluate({ ...base, humanApproved: false });
    const log = engine.getAuditLog();
    expect(log).toHaveLength(2);
    expect(log[0].action).toBe("safety.allow");
    expect(log[1].action).toBe("safety.require_approval");
    expect(log[0].actorUserId).toBe("user-1");
  });
});

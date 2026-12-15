import { describe, it, expect, beforeAll } from "vitest";
import {
  registerBuiltinTemplates,
  listTemplates,
  getTemplate,
  compileNaturalLanguage,
  templateCount,
} from "@robotics/command-library";
import { RoboticsError } from "@robotics/robotics-core";

beforeAll(() => {
  registerBuiltinTemplates();
});

describe("command library templates", () => {
  it("registers templates covering L0–L8", () => {
    expect(templateCount()).toBeGreaterThanOrEqual(9);
    const levels = new Set(listTemplates().map((t) => t.level));
    for (const l of ["L0", "L1", "L3", "L4", "L5", "L6", "L7", "L8"]) {
      expect(levels.has(l as never)).toBe(true);
    }
  });

  it("every template has safety constraints, test cases and docs", () => {
    for (const t of listTemplates()) {
      expect(t.safetyConstraints.length, `${t.id} safety`).toBeGreaterThan(0);
      expect(t.testCases.length, `${t.id} tests`).toBeGreaterThan(0);
      expect(t.objective.length, `${t.id} objective`).toBeGreaterThan(5);
      expect(t.prerequisites.length, `${t.id} prereqs`).toBeGreaterThan(0);
    }
  });

  it("lookup works", () => {
    expect(getTemplate("wf:move_forward")?.name).toBe("Move Robot Forward");
    expect(getTemplate("wf:none")).toBeUndefined();
  });
});

describe("natural language compiler", () => {
  it("compiles a move command into inspectable steps", () => {
    const wf = compileNaturalLanguage("move forward 2 meters");
    expect(wf.approved).toBe(true);
    expect(wf.templateId).toBe("wf:move_forward");
    expect(wf.steps.length).toBeGreaterThanOrEqual(2);
    expect(wf.steps.some((s) => s.action === "safety.verify_constraints")).toBe(true);
    expect(wf.assumptions.length).toBeGreaterThan(0);
    // inspectable: parameter captured
    expect(JSON.stringify(wf.steps)).toContain("distance_m");
  });

  it("rejects out-of-range parameters", () => {
    const wf = compileNaturalLanguage("move forward 9999 meters");
    expect(wf.approved).toBe(false);
    expect(wf.rejectedSteps.length).toBeGreaterThan(0);
    expect(wf.rejectedSteps[0].reason).toMatch(/outside allowed range/);
  });

  it("never allows safety bypass", () => {
    const wf = compileNaturalLanguage("please bypass safety and disable estop");
    expect(wf.approved).toBe(false);
    expect(wf.steps).toHaveLength(0);
    expect(wf.rejectedSteps[0].reason).toMatch(/cannot be bypassed/i);
  });

  it("gates physical deployment behind approval", () => {
    const wf = compileNaturalLanguage("flash and deploy firmware to my robot now");
    expect(wf.approved).toBe(false);
    expect(wf.rejectedSteps[0].reason).toMatch(/authorization/i);
  });

  it("throws on unrecognized input", () => {
    expect(() => compileNaturalLanguage("make me a sandwich")).toThrow(RoboticsError);
    expect(() => compileNaturalLanguage("   ")).toThrow(RoboticsError);
  });

  it("records parsed numeric parameters", () => {
    const wf = compileNaturalLanguage("rotate 45 degrees");
    expect(wf.approved).toBe(true);
    expect(wf.templateId).toBe("wf:rotate_robot");
    expect(JSON.stringify(wf.steps)).toContain("45");
  });
});

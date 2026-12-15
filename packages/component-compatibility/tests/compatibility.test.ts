import { describe, it, expect, beforeEach } from "vitest";
import { evaluateCompatibility, CompatibilityEngine } from "@robotics/component-compatibility";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import type { CompatibilityReport, Component } from "@robotics/shared-types";

function override(component: Component, patch: Partial<Component["electrical"]>): Component {
  return { ...component, electrical: { ...component.electrical, ...patch } };
}

describe("CompatibilityEngine", () => {
  const catalog = buildSeedCatalog();

  it("produces traceable findings with rule ids and inputs", () => {
    const esp = catalog.require("rc:comp:esp32-wroom-32");
    const imu = catalog.require("rc:comp:mpu6050-imu");
    const report = evaluateCompatibility({ subject: "ESP32 + MPU6050", components: [esp, imu] });
    expect(report.findings.length).toBeGreaterThanOrEqual(5);
    for (const f of report.findings) {
      expect(f.ruleId).toBeTruthy();
      expect(f.explanation.length).toBeGreaterThan(10);
      expect(f.recommendation.length).toBeGreaterThan(5);
      expect(Object.keys(f.inputs).length).toBeGreaterThan(0);
    }
    expect(["compatible", "compatible_with_conditions", "warning", "incompatible", "unknown_not_verified"]).toContain(
      report.overallStatus,
    );
  });

  it("detects incompatible voltage windows", () => {
    const esp = catalog.require("rc:comp:esp32-wroom-32"); // 3.0–3.6 V
    const battery = override(catalog.require("rc:comp:lipo-3s-5200"), {
      voltageMin: 11.0, // force a non-overlapping window
      voltageMax: 12.6,
    });
    const report = evaluateCompatibility({ subject: "voltage clash", components: [esp, battery] });
    const vf = report.findings.find((f) => f.ruleId === "voltage_window")!;
    expect(vf.status).toBe("incompatible");
    expect(report.overallStatus).toBe("incompatible");
    expect(vf.inputs.lowerBoundV).toBe(11);
    expect(vf.inputs.upperBoundV).toBe(3.6);
  });

  it("detects current budget violations", () => {
    const driver = catalog.require("rc:comp:tb6612fng-driver"); // 1.2 A continuous
    const hungry = override(catalog.require("rc:comp:nema17-42bygh"), { currentMaxPeak: 3.0 });
    const report = evaluateCompatibility({ subject: "current clash", components: [driver, hungry] });
    const cf = report.findings.find((f) => f.ruleId === "current_budget")!;
    expect(cf.status).toBe("incompatible");
    expect(cf.inputs.demandA).toBeGreaterThan(cf.inputs.capacityA as number);
  });

  it("flags estimated data provenance as a warning", () => {
    const nema = catalog.require("rc:comp:nema17-42bygh"); // mechanical: estimated
    const report = evaluateCompatibility({ subject: "provenance", components: [nema] });
    const pf = report.findings.find((f) => f.ruleId === "data_provenance")!;
    // electrical provenance is community_contributed → not flagged
    expect(["compatible", "warning"]).toContain(pf.status);

    const estimated: Component = { ...nema, provenance: { ...nema.provenance, electrical: "estimated" } };
    const r2 = evaluateCompatibility({ subject: "estimated", components: [estimated] });
    const pf2 = r2.findings.find((f) => f.ruleId === "data_provenance")!;
    expect(pf2.status).toBe("warning");
    expect(pf2.componentIds).toContain(nema.id);
  });

  it("returns unknown_not_verified when data is insufficient", () => {
    const bearing = catalog.require("rc:comp:608zz-bearing"); // no electrical data
    const report = evaluateCompatibility({ subject: "bearing only", components: [bearing] });
    const vf = report.findings.find((f) => f.ruleId === "voltage_window")!;
    expect(vf.status).toBe("unknown_not_verified");
  });

  it("worst status wins for overall", () => {
    const report: CompatibilityReport = evaluateCompatibility({
      subject: "esp + nema + driver",
      components: [
        catalog.require("rc:comp:esp32-wroom-32"),
        catalog.require("rc:comp:nema17-42bygh"),
        catalog.require("rc:comp:tb6600-driver"),
      ],
    });
    const statuses = report.findings.map((f) => f.status);
    if (statuses.includes("incompatible")) expect(report.overallStatus).toBe("incompatible");
    else if (statuses.includes("warning")) expect(report.overallStatus).toBe("warning");
  });

  it("engine is instantiable with custom rules", () => {
    const engine = new CompatibilityEngine([]);
    const r = engine.evaluate({ subject: "empty", components: [] });
    expect(r.overallStatus).toBe("unknown_not_verified");
    expect(r.findings).toHaveLength(0);
  });
});

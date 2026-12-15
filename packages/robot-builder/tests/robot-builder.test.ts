import { describe, it, expect } from "vitest";
import { validateAssembly, generateBom, bomToCsv } from "@robotics/robot-builder";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import type { Assembly } from "@robotics/shared-types";

const catalog = buildSeedCatalog();

function baseAssembly(): Assembly {
  return {
    id: "asm_test_1",
    name: "Test Mobile Base",
    robotType: "wheeled",
    revision: 1,
    components: [
      {
        instanceId: "mcu-1",
        componentId: "rc:comp:esp32-wroom-32",
        positionMm: { x: 0, y: 0, z: 10 },
        rotationDeg: { roll: 0, pitch: 0, yaw: 0 },
      },
      {
        instanceId: "drv-1",
        componentId: "rc:comp:tb6612fng-driver",
        positionMm: { x: 30, y: 0, z: 10 },
        rotationDeg: { roll: 0, pitch: 0, yaw: 0 },
      },
      {
        instanceId: "bat-1",
        componentId: "rc:comp:lipo-3s-5200",
        positionMm: { x: 0, y: 40, z: 5 },
        rotationDeg: { roll: 0, pitch: 0, yaw: 0 },
      },
      {
        instanceId: "motor-1",
        componentId: "rc:comp:nema17-42bygh",
        positionMm: { x: 60, y: 20, z: 15 },
        rotationDeg: { roll: 0, pitch: 0, yaw: 90 },
      },
    ],
    joints: [
      { id: "j-1", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "drv-1" },
      {
        id: "j-2",
        kind: "revolute",
        parentInstanceId: "drv-1",
        childInstanceId: "motor-1",
        axis: { x: 0, y: 0, z: 1 },
        limitsDeg: { min: -90, max: 90 },
      },
    ],
    nets: [
      {
        id: "net-power",
        name: "POWER_12V",
        memberInstanceIds: ["bat-1", "drv-1"],
        nominalVoltageV: 11.1,
      },
      {
        id: "net-signal",
        name: "PWM_M1",
        memberInstanceIds: ["mcu-1", "drv-1"],
        nominalVoltageV: 3.3,
      },
    ],
  };
}

describe("validateAssembly", () => {
  it("accepts a well-formed assembly", () => {
    const result = validateAssembly(baseAssembly(), catalog);
    expect(result.valid).toBe(true);
    // floating bat? bat-1 is not in any joint → floating warning expected
    expect(result.issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("rejects unknown components", () => {
    const asm = baseAssembly();
    asm.components[0].componentId = "rc:comp:does-not-exist";
    const result = validateAssembly(asm, catalog);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === "UNKNOWN_COMPONENT")).toBe(true);
  });

  it("rejects dangling joints", () => {
    const asm = baseAssembly();
    asm.joints.push({ id: "j-x", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "ghost" });
    const result = validateAssembly(asm, catalog);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === "DANGLING_JOINT")).toBe(true);
  });

  it("warns on movable joint without limits", () => {
    const asm = baseAssembly();
    asm.joints[1].limitsDeg = undefined;
    const result = validateAssembly(asm, catalog);
    expect(result.issues.some((i) => i.code === "JOINT_WITHOUT_LIMITS")).toBe(true);
  });

  it("warns on dangling net members", () => {
    const asm = baseAssembly();
    asm.nets[0].memberInstanceIds.push("ghost");
    const result = validateAssembly(asm, catalog);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === "DANGLING_NET")).toBe(true);
  });

  it("flags empty assembly", () => {
    const asm = baseAssembly();
    asm.components = [];
    asm.joints = [];
    asm.nets = [];
    const result = validateAssembly(asm, catalog);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === "EMPTY_ASSEMBLY")).toBe(true);
  });
});

describe("generateBom", () => {
  it("aggregates quantities from actual assembly data", () => {
    const asm = baseAssembly();
    // duplicate a motor
    asm.components.push({ ...asm.components[3], instanceId: "motor-2" });
    const bom = generateBom(asm, catalog);
    expect(bom.lines).toHaveLength(4);
    const motorLine = bom.lines.find((l) => l.componentId === "rc:comp:nema17-42bygh")!;
    expect(motorLine.quantity).toBe(2);
    const totalQty = bom.lines.reduce((s, l) => s + l.quantity, 0);
    expect(totalQty).toBe(asm.components.length);
  });

  it("does not fabricate totals when prices are missing", () => {
    const bom = generateBom(baseAssembly(), catalog);
    expect(bom.totalPrice).toBeNull();
    expect(bom.caveats.length).toBeGreaterThan(0);
    expect(bom.lines.every((l) => l.unitPrice === null)).toBe(true);
  });

  it("sums prices when every line is priced", () => {
    const asm = baseAssembly();
    // inject prices via a modified catalog
    const priced = buildSeedCatalog();
    for (const id of ["rc:comp:esp32-wroom-32", "rc:comp:tb6612fng-driver", "rc:comp:lipo-3s-5200", "rc:comp:nema17-42bygh"]) {
      const c = priced.require(id);
      c.metadata.priceIndicative = { amount: 10, currency: "USD", source: "test" };
    }
    const bom = generateBom(asm, priced);
    expect(bom.totalPrice).toEqual({ amount: 40, currency: "USD" });
    expect(bom.caveats).toHaveLength(0);
  });

  it("exports valid CSV", () => {
    const bom = generateBom(baseAssembly(), catalog);
    const csv = bomToCsv(bom);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("part_number");
    expect(lines).toHaveLength(bom.lines.length + 1);
    // no stray commas breaking column count
    for (const line of lines) {
      expect(line.split(",").length).toBe(9);
    }
  });

  it("throws on unknown component instead of guessing", () => {
    const asm = baseAssembly();
    asm.components[0].componentId = "rc:comp:ghost";
    expect(() => generateBom(asm, catalog)).toThrow(/unknown component/i);
  });
});

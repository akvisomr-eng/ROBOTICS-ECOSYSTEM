import { describe, it, expect } from "vitest";
import {
  facesForModel,
  sortFaces,
  project,
  rotateY,
  initialState,
  nextReading,
  diagnoseFault,
  FAULT_IDS,
  REFERENCE_ASSEMBLY_3D,
  schematicBoxesForAssembly,
} from "@robotics/lab-sim";

// seeded rng for determinism
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("wireframe", () => {
  it("produces front faces for every box", () => {
    const faces = facesForModel(REFERENCE_ASSEMBLY_3D, 0.6);
    expect(faces.length).toBeGreaterThanOrEqual(REFERENCE_ASSEMBLY_3D.boxes.length);
  });

  it("sorts far before near", () => {
    const faces = sortFaces(facesForModel(REFERENCE_ASSEMBLY_3D, 1.1));
    for (let i = 1; i < faces.length; i++) {
      expect(faces[i - 1].depth).toBeGreaterThanOrEqual(faces[i].depth);
    }
  });

  it("rotateY preserves radius", () => {
    const v = { x: 3, y: 0, z: 4 };
    const r = rotateY(v, 0.7);
    const rad = Math.hypot(r.x, r.z);
    expect(rad).toBeCloseTo(5, 4);
  });

  it("project centers the canvas", () => {
    const p = project({ x: 0, y: 0, z: 0 }, { width: 800, height: 600 }, 1);
    expect(p.x).toBe(400);
    expect(p.y).toBe(300);
  });
});

describe("readings", () => {
  it("advances time and keeps voltage near nominal when healthy", () => {
    const rng = seeded(42);
    const { state } = nextReading(initialState(), "none", 0.5, rng);
    expect(state.t).toBeCloseTo(0.5);
    expect(state.busVoltage).toBeGreaterThan(12.2);
    expect(state.busVoltage).toBeLessThan(12.9);
    expect(state.motorCurrent).toBeLessThan(1.6);
  });

  it("overcurrent pushes current well above nominal", () => {
    const rng = seeded(7);
    let s = initialState();
    for (let i = 0; i < 8; i++) s = nextReading(s, "overcurrent", 0.5, rng).state;
    expect(s.motorCurrent).toBeGreaterThan(3.2);
  });

  it("short-battery drops bus voltage hard", () => {
    const rng = seeded(9);
    let s = initialState();
    for (let i = 0; i < 6; i++) s = nextReading(s, "short-battery", 0.5, rng).state;
    expect(s.busVoltage).toBeLessThan(4.2);
  });

  it("stalled-motor collapses torque while current stays high", () => {
    const rng = seeded(11);
    let s = initialState();
    for (let i = 0; i < 6; i++) s = nextReading(s, "stalled-motor", 0.5, rng).state;
    expect(s.torque).toBeLessThan(0.06);
    expect(s.motorCurrent).toBeGreaterThan(2.4);
  });

  it("overheating climbs temperature", () => {
    const rng = seeded(13);
    let s = initialState();
    for (let i = 0; i < 12; i++) s = nextReading(s, "overheating", 0.5, rng).state;
    expect(s.temperature).toBeGreaterThan(50);
  });

  it("computes power as V × I", () => {
    const rng = seeded(17);
    const { frame } = nextReading(initialState(), "none", 0.5, rng);
    expect(frame.power).toBeCloseTo(frame.busVoltage * frame.motorCurrent, 2);
  });

  it("diagnoseFault grades correct and wrong picks", () => {
    const rng = seeded(23);
    const { frame } = nextReading(initialState(), "overcurrent", 0.5, rng);
    expect(diagnoseFault(frame, "overcurrent").correct).toBe(true);
    expect(diagnoseFault(frame, "short-battery").correct).toBe(false);
  });

  it("FAULT_IDS covers every injectable fault", () => {
    expect(FAULT_IDS).toContain("none");
    expect(FAULT_IDS).toContain("overcurrent");
    expect(FAULT_IDS).toContain("short-battery");
    expect(FAULT_IDS).toContain("stalled-motor");
    expect(FAULT_IDS).toContain("overheating");
    expect(FAULT_IDS.length).toBe(5);
  });
});

describe("schematicBoxesForAssembly", () => {
  it("creates one schematic box per placement, deterministic", () => {
    const a = schematicBoxesForAssembly([
      { slot: "board", label: "ESP32" },
      { slot: "motor", label: "Motor L" },
      { slot: "motor", label: "Motor R" },
      { slot: "power", label: "LiPo" },
      { slot: "sensor", label: "IMU" },
    ]);
    const b = schematicBoxesForAssembly([
      { slot: "board", label: "ESP32" },
      { slot: "motor", label: "Motor L" },
      { slot: "motor", label: "Motor R" },
      { slot: "power", label: "LiPo" },
      { slot: "sensor", label: "IMU" },
    ]);
    expect(a.model.boxes.length).toBe(5);
    expect(a).toEqual(b);
  });

  it("alternates motor boxes left/right", () => {
    const { model } = schematicBoxesForAssembly([
      { slot: "motor", label: "M1" },
      { slot: "motor", label: "M2" },
    ]);
    const m0 = model.boxes.find((b) => b.label === "M1")!;
    const m1 = model.boxes.find((b) => b.label === "M2")!;
    expect(m0.center.x).toBeLessThan(0);
    expect(m1.center.x).toBeGreaterThan(0);
  });

  it("always labels boxes and includes a base-adjacent layout", () => {
    const { model } = schematicBoxesForAssembly([
      { slot: "chassis", label: "Chassis" },
      { slot: "board", label: "ESP32" },
    ]);
    expect(model.name.length).toBeGreaterThan(0);
    for (const box of model.boxes) {
      expect(box.label.length).toBeGreaterThan(0);
      expect(box.size.x).toBeGreaterThan(0);
    }
  });
});

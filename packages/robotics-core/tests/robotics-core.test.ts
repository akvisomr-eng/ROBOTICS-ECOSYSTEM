import { describe, it, expect } from "vitest";
import {
  electricPower,
  batteryRuntimeHours,
  outputTorque,
  outputRpm,
  wheelLinearSpeed,
  aabbOverlap,
  units,
  makeId,
  RoboticsError,
} from "@robotics/robotics-core";

describe("robotics-core electrical", () => {
  it("computes power", () => {
    expect(electricPower(12, 2)).toBe(24);
  });

  it("computes battery runtime", () => {
    expect(batteryRuntimeHours(100, 20)).toBe(5);
  });

  it("rejects non-positive load", () => {
    expect(() => batteryRuntimeHours(100, 0)).toThrow(RoboticsError);
  });
});

describe("robotics-core mechanical", () => {
  it("applies gear ratio and efficiency", () => {
    expect(outputTorque(1, 10, 0.9)).toBeCloseTo(9);
    expect(outputRpm(3000, 10)).toBe(300);
  });

  it("rejects invalid ratio", () => {
    expect(() => outputTorque(1, 0)).toThrow(RoboticsError);
  });

  it("computes wheel speed", () => {
    // 60 rpm with 0.05 m radius → 2π·0.05 m/s ≈ 0.314 m/s
    expect(wheelLinearSpeed(60, 0.05)).toBeCloseTo(Math.PI * 0.1, 6);
  });
});

describe("robotics-core geometry & units", () => {
  it("detects AABB overlap", () => {
    const a = { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } };
    const b = { min: { x: 0.5, y: 0.5, z: 0.5 }, max: { x: 2, y: 2, z: 2 } };
    const c = { min: { x: 2, y: 2, z: 2 }, max: { x: 3, y: 3, z: 3 } };
    expect(aabbOverlap(a, b)).toBe(true);
    expect(aabbOverlap(a, c)).toBe(false);
  });

  it("converts units", () => {
    expect(units.inchToMm(1)).toBe(25.4);
    expect(units.lbsToKg(1)).toBeCloseTo(0.45359237);
  });

  it("makes prefixed ids", () => {
    expect(makeId("asm").startsWith("asm_")).toBe(true);
  });
});

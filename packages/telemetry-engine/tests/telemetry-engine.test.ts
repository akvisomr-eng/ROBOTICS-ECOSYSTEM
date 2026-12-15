import { describe, it, expect } from "vitest";
import { TelemetryRecorder, TelemetryChannel } from "@robotics/telemetry-engine";
import { RoboticsError } from "@robotics/robotics-core";
import type { TelemetrySample } from "@robotics/shared-types";

const s = (t: number, value: number, extra: Partial<TelemetrySample> = {}): TelemetrySample => ({
  t,
  value,
  unit: "m",
  origin: "simulated",
  quality: "good",
  ...extra,
});

describe("TelemetryChannel", () => {
  it("stores samples and computes stats", () => {
    const ch = new TelemetryChannel("range_front", "m");
    ch.push(s(1000, 1.0));
    ch.push(s(1100, 1.5));
    ch.push(s(1200, 2.0));
    const stats = ch.stats();
    expect(stats.count).toBe(3);
    expect(stats.min).toBe(1.0);
    expect(stats.max).toBe(2.0);
    expect(stats.mean).toBeCloseTo(1.5);
    expect(ch.latest()?.value).toBe(2.0);
  });

  it("rejects unit mismatches", () => {
    const ch = new TelemetryChannel("voltage", "V");
    expect(() => ch.push(s(1000, 5, { unit: "A" }))).toThrow(RoboticsError);
  });

  it("rejects out-of-order timestamps", () => {
    const ch = new TelemetryChannel("x", "m");
    ch.push(s(2000, 1));
    expect(() => ch.push(s(1500, 1))).toThrow(/OUT_OF_ORDER|before last/);
  });

  it("marks gaps as dropped-window events", () => {
    const ch = new TelemetryChannel("x", "m");
    ch.push(s(1000, 1));
    ch.push(s(5000, 1)); // >1 s gap
    expect(ch.dropped).toBe(1);
  });

  it("tracks origin and flags mixed origins", () => {
    const ch = new TelemetryChannel("x", "m");
    ch.push(s(1000, 1, { origin: "simulated" }));
    expect(ch.origin()).toBe("simulated");
    ch.push(s(1100, 1, { origin: "measured" }));
    expect(ch.origin()).toBe("mixed");
  });

  it("CSV export includes provenance columns", () => {
    const ch = new TelemetryChannel("x", "m");
    ch.push(s(1000, 1, { origin: "measured", quality: "suspect" }));
    const csv = ch.toCsv();
    expect(csv.split("\n")[0]).toBe("t_ms,value,unit,origin,quality");
    expect(csv).toContain("measured");
    expect(csv).toContain("suspect");
  });

  it("window filter respects time bounds", () => {
    const ch = new TelemetryChannel("x", "m");
    ch.push(s(1000, 1));
    ch.push(s(2000, 2));
    ch.push(s(3000, 3));
    expect(ch.window(1500, 2500)).toHaveLength(1);
  });
});

describe("TelemetryRecorder", () => {
  it("creates and lists channels", () => {
    const rec = new TelemetryRecorder();
    rec.channel("joint_1_pos", "deg");
    rec.channel("bus_voltage", "V");
    expect(rec.list()).toHaveLength(2);
    expect(rec.get("joint_1_pos")).toBeDefined();
    // idempotent channel lookup
    expect(rec.channel("joint_1_pos", "deg")).toBe(rec.get("joint_1_pos"));
  });

  it("aggregates health", () => {
    const rec = new TelemetryRecorder();
    const ch = rec.channel("x", "m");
    ch.push(s(1000, 1));
    ch.push(s(4000, 2));
    ch.markDropped();
    const h = rec.health();
    expect(h.channels).toBe(1);
    expect(h.totalSamples).toBe(2);
    expect(h.totalDropped).toBe(2); // 1 gap + 1 explicit
  });
});

/**
 * telemetry-engine — time-series channel recording, statistics, and export.
 *
 * Samples carry origin (simulated/measured/estimated/replayed) and quality so
 * consumers can never confuse a simulated reading with a measured one.
 */

import type { SignalOrigin, TelemetrySample } from "@robotics/shared-types";
import { RoboticsError } from "@robotics/robotics-core";

export interface ChannelStats {
  count: number;
  min: number;
  max: number;
  mean: number;
  /** Sample-to-sample delta mean (simple slope estimate). */
  trendPerSample: number;
  dropped: number;
}

export class TelemetryChannel {
  private samples: TelemetrySample[] = [];
  private droppedCount = 0;
  private lastSeq = -1;

  constructor(
    public readonly name: string,
    public readonly unit: string,
    private readonly capacity = 100_000,
  ) {}

  /** Append a sample; detects out-of-order/dropped sequence via timestamps. */
  push(sample: TelemetrySample): void {
    if (sample.unit !== this.unit) {
      throw new RoboticsError(
        "UNIT_MISMATCH",
        `channel ${this.name} expects ${this.unit}, got ${sample.unit}`,
      );
    }
    const prev = this.samples[this.samples.length - 1];
    if (prev && sample.t < prev.t) {
      throw new RoboticsError("OUT_OF_ORDER", `channel ${this.name}: sample before last timestamp`);
    }
    if (prev && sample.t - prev.t > 1000) {
      // >1 s gap at typical rates counts as a dropped-window event.
      this.droppedCount += 1;
    }
    this.samples.push(sample);
    if (this.samples.length > this.capacity) {
      this.samples.splice(0, this.samples.length - this.capacity);
    }
    this.lastSeq += 1;
  }

  /** Record an intentionally dropped sample slot (e.g. network loss). */
  markDropped(): void {
    this.droppedCount += 1;
  }

  get size(): number {
    return this.samples.length;
  }

  get dropped(): number {
    return this.droppedCount;
  }

  latest(): TelemetrySample | undefined {
    return this.samples[this.samples.length - 1];
  }

  origin(): SignalOrigin | "mixed" {
    const origins = new Set(this.samples.map((s) => s.origin));
    if (origins.size === 0) return "mixed";
    if (origins.size === 1) return [...origins][0];
    return "mixed";
  }

  window(fromT: number, toT: number): TelemetrySample[] {
    return this.samples.filter((s) => s.t >= fromT && s.t <= toT);
  }

  stats(): ChannelStats {
    if (this.samples.length === 0) {
      return { count: 0, min: NaN, max: NaN, mean: NaN, trendPerSample: NaN, dropped: this.droppedCount };
    }
    const values = this.samples.map((s) => s.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    let trend = 0;
    if (values.length > 1) {
      trend = (values[values.length - 1] - values[0]) / (values.length - 1);
    }
    return { count: values.length, min, max, mean, trendPerSample: trend, dropped: this.droppedCount };
  }

  /** Export as CSV with provenance columns — never strips origin/quality. */
  toCsv(): string {
    const header = "t_ms,value,unit,origin,quality";
    const rows = this.samples.map(
      (s) => `${s.t},${s.value},${s.unit},${s.origin},${s.quality}`,
    );
    return [header, ...rows].join("\n");
  }
}

export class TelemetryRecorder {
  private readonly channels = new Map<string, TelemetryChannel>();

  channel(name: string, unit: string): TelemetryChannel {
    let ch = this.channels.get(name);
    if (!ch) {
      ch = new TelemetryChannel(name, unit);
      this.channels.set(name, ch);
    }
    return ch;
  }

  get(name: string): TelemetryChannel | undefined {
    return this.channels.get(name);
  }

  list(): string[] {
    return [...this.channels.keys()];
  }

  /** Aggregate health across channels: dropped samples and backlog signal. */
  health(): { channels: number; totalSamples: number; totalDropped: number } {
    let totalSamples = 0;
    let totalDropped = 0;
    for (const ch of this.channels.values()) {
      totalSamples += ch.size;
      totalDropped += ch.dropped;
    }
    return { channels: this.channels.size, totalSamples, totalDropped };
  }
}

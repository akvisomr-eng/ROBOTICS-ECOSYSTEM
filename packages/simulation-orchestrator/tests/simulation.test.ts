import { describe, it, expect } from "vitest";
import {
  SimulationOrchestrator,
  EngineUnavailableError,
  selectEngine,
  pointMassModel,
  pendulumModel,
  defaultOrchestrator,
} from "@robotics/simulation-orchestrator";
import type { EngineAdapter, SimulationTaskKind, TaskRequirements } from "@robotics/simulation-orchestrator";

describe("reference simulator", () => {
  it("runs the point-mass model and returns finite frames", async () => {
    const { result, selection } = await defaultOrchestrator.run(
      pointMassModel(1, 2), // 2 N on 1 kg → a = 2 m/s²
      { kind: "kinematics", deterministic: true },
      { maxFrames: 100 },
    );
    expect(result.engine).toBe("reference");
    expect(result.origin).toBe("simulated");
    expect(result.frames.length).toBe(100);
    expect(result.frames.every((f) => f.state.every(Number.isFinite))).toBe(true);
    expect(selection[0].engine).toBe("reference");
    expect(selection[0].factors.length).toBeGreaterThan(0);
  });

  it("is deterministic: same input, identical frames", async () => {
    const run = () =>
      defaultOrchestrator.run(pendulumModel(), { kind: "kinematics" }, { maxFrames: 50 });
    const a = (await run()).result;
    const b = (await run()).result;
    expect(a.frames).toEqual(b.frames);
  });

  it("point mass velocity matches analytic a*t within integrator error", async () => {
    const { result } = await defaultOrchestrator.run(
      pointMassModel(1, 2),
      { kind: "kinematics" },
      { maxFrames: 101 }, // frames record pre-step state: index 100 is t = 100×0.01 s
    );
    const finalV = result.frames[result.frames.length - 1].state[1];
    // semi-implicit Euler on constant accel: v_n = a*dt*n exactly → 2.0 at t=1s
    expect(finalV).toBeCloseTo(2.0, 6);
  });

  it("pendulum stays bounded for a quarter period", async () => {
    const { result } = await defaultOrchestrator.run(
      pendulumModel(0.5),
      { kind: "kinematics" },
      { maxFrames: 100 },
    );
    for (const f of result.frames) {
      expect(Math.abs(f.state[0])).toBeLessThanOrEqual(Math.PI / 2 + 0.2);
    }
  });

  it("refuses task kinds it does not support", async () => {
    await expect(
      defaultOrchestrator.run(pointMassModel(), { kind: "contact_rich" }, {}),
    ).rejects.toThrow(EngineUnavailableError);
  });

  it("reports timing class honestly (never hard real-time)", () => {
    const ref = defaultOrchestrator.get("reference");
    expect(ref.timingClass).not.toBe("hard_realtime");
    for (const a of defaultOrchestrator.list()) {
      expect(["soft_realtime_browser", "native_best_effort", "offline_batch", "not_applicable"]).toContain(
        a.timingClass,
      );
    }
  });
});

describe("engine registry", () => {
  it("registers all spec engines as adapters", () => {
    const ids = defaultOrchestrator.list().map((a) => a.id).sort();
    expect(ids).toEqual(
      ["drake", "gazebo", "isaac_sim", "mujoco", "physx", "rapier", "reference", "webots"].sort(),
    );
  });

  it("every adapter declares availability with a reason/detail", () => {
    for (const a of defaultOrchestrator.list()) {
      const avail = a.availability();
      if (avail.status === "available") expect(avail.detail.length).toBeGreaterThan(5);
      else expect(avail.reason.length).toBeGreaterThan(5);
    }
  });

  it("unwired adapters throw instead of fabricating results", async () => {
    const mujoco = defaultOrchestrator.get("mujoco");
    expect(mujoco.availability().status).toBe("unavailable");
    await expect(
      mujoco.run(pointMassModel(), { kind: "contact_rich" }),
    ).rejects.toThrow(EngineUnavailableError);
  });

  it("explicit engine selection surfaces unavailability", async () => {
    await expect(
      defaultOrchestrator.run(
        pointMassModel(),
        { kind: "kinematics" },
        { engine: "isaac_sim" },
      ),
    ).rejects.toThrow(/isaac_sim.*unavailable|unavailable/i);
  });
});

describe("selectEngine", () => {
  const task = (t: Partial<TaskRequirements> = {}): TaskRequirements => ({
    kind: "kinematics",
    ...t,
  });

  it("ranks the available engine first for browser kinematics", () => {
    const ranking = selectEngine(task({ browserPreferred: true }));
    expect(ranking[0].engine).toBe("reference");
    expect(ranking[0].score).toBeGreaterThan(0);
  });

  it("puts unavailable engines last with traceable factors", () => {
    const ranking = selectEngine(task({ kind: "contact_rich" }));
    const last = ranking[ranking.length - 1];
    expect(last.score).toBeLessThan(0);
    expect(last.factors.some((f) => f.startsWith("unavailable:"))).toBe(true);
  });

  it("explains why the reference adapter cannot run contact-rich tasks", () => {
    const ranking = selectEngine(task({ kind: "contact_rich" }));
    const ref = ranking.find((r) => r.engine === "reference")!;
    expect(ref.factors).toContain('does not support task kind "contact_rich"');
    expect(ref.score).toBeLessThan(100); // available bonus but kind penalty
  });

  it("is deterministic: identical rankings across calls", () => {
    const a = selectEngine(task({ browserPreferred: true, deterministic: true }));
    const b = selectEngine(task({ browserPreferred: true, deterministic: true }));
    expect(a).toEqual(b);
  });

  it("penalises non-browser engines when browser is preferred", () => {
    const withPref = selectEngine(task({ browserPreferred: true }));
    const withoutPref = selectEngine(task());
    const withIdx = withPref.findIndex((r) => r.engine === "mujoco");
    const withoutIdx = withoutPref.findIndex((r) => r.engine === "mujoco");
    expect(withIdx).toBeGreaterThan(withoutIdx);
  });
});

describe("SimulationOrchestrator", () => {
  it("rejects unknown engine ids", () => {
    const orch = new SimulationOrchestrator();
    expect(() => orch.get("not_an_engine" as never)).toThrow(EngineUnavailableError);
  });

  it("works with an empty registry by reporting no engine", async () => {
    const empty = new SimulationOrchestrator([]);
    await expect(
      empty.run(pointMassModel(), { kind: "kinematics" }, {}),
    ).rejects.toThrow(/No available engine/);
  });

  it("accepts a custom adapter (extension point)", async () => {
    const custom: EngineAdapter = {
      id: "reference",
      name: "Test double",
      description: "test",
      timingClass: "offline_batch",
      supportedKinds: ["kinematics"],
      availability: () => ({ status: "available", detail: "test double" }),
      run: async () => ({
        engine: "reference",
        timingClass: "offline_batch" as const,
        origin: "simulated" as const,
        frames: [],
        steps: 0,
        dt: 0.01,
        seeded: false,
        wallClockMs: 0,
        notes: ["custom adapter"],
      }),
    };
    const orch = new SimulationOrchestrator([custom]);
    const { result } = await orch.run(pointMassModel(), { kind: "kinematics" }, {});
    expect(result.notes).toContain("custom adapter");
  });

  it("returns selection trace alongside results", async () => {
    const { selection } = await defaultOrchestrator.run(
      pendulumModel(),
      { kind: "kinematics" },
      { maxFrames: 10 },
    );
    expect(selection.length).toBe(defaultOrchestrator.list().length);
    for (const s of selection) expect(s.factors.length).toBeGreaterThan(0);
  });
});

describe("task coverage honesty", () => {
  const kinds: SimulationTaskKind[] = [
    "kinematics",
    "rigid_body_dynamics",
    "contact_rich",
    "sensor_ray_tracing",
    "control_loop",
    "learned_policy_rollout",
  ];

  it("every task kind has at least one adapter declaring support", () => {
    for (const kind of kinds) {
      const supported = defaultOrchestrator
        .list()
        .filter((a) => a.supportedKinds.includes(kind));
      expect(supported.length, `no adapter claims ${kind}`).toBeGreaterThan(0);
    }
  });

  it("only 'reference' is actually available today", () => {
    const available = defaultOrchestrator
      .list()
      .filter((a) => a.availability().status === "available")
      .map((a) => a.id);
    expect(available).toEqual(["reference"]);
  });
});

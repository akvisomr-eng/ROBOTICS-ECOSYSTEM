/**
 * simulation-orchestrator — multi-engine simulation adapter layer.
 *
 * Design rules (spec: no monolithic physics engine; orchestration only):
 * - Every engine is an adapter behind one interface; the orchestrator
 *   selects by task requirements and always explains the choice.
 * - Adapters declare honest availability: an engine that is not installed
 *   or not wired reports `unavailable` with a reason — never a fake run.
 * - No hard-real-time claims from browser execution: timing class is a
 *   declared, testable property (`soft_realtime_browser` etc.).
 * - The built-in reference simulator is a real, deterministic integrator
 *   for curriculum-scale models — labelled `reference`, not a substitute
 *   for MuJoCo/Isaac fidelity.
 */

import type { SignalOrigin } from "@robotics/shared-types";

// ---------------------------------------------------------------------------
// Contracts
// ---------------------------------------------------------------------------

export type EngineId =
  | "reference"
  | "rapier"
  | "mujoco"
  | "gazebo"
  | "webots"
  | "drake"
  | "isaac_sim"
  | "physx";

/**
 * Timing guarantee class. Browser engines are ALWAYS soft real-time —
 * this enum exists so nobody can accidentally claim otherwise.
 */
export type TimingClass =
  | "soft_realtime_browser"
  | "native_best_effort"
  | "offline_batch"
  | "not_applicable";

export type AdapterAvailability =
  | { status: "available"; detail: string }
  | { status: "unavailable"; reason: string };

export type SimulationTaskKind =
  | "kinematics"
  | "rigid_body_dynamics"
  | "contact_rich"
  | "sensor_ray_tracing"
  | "control_loop"
  | "learned_policy_rollout";

export interface TaskRequirements {
  kind: SimulationTaskKind;
  /** Prefer running in the browser (no native install). */
  browserPreferred?: boolean;
  /** Maximum wall-clock budget in ms for the run. */
  timeBudgetMs?: number;
  /** Require deterministic replay (seeded). */
  deterministic?: boolean;
}

export interface SimulationFrame {
  t: number;
  /** Flat state vector; meaning is declared per model in `stateLayout`. */
  state: number[];
}

export interface SimulationResult {
  engine: EngineId;
  timingClass: TimingClass;
  origin: Extract<SignalOrigin, "simulated">;
  frames: SimulationFrame[];
  steps: number;
  dt: number;
  seeded: boolean;
  seed?: number;
  wallClockMs: number;
  /** Traceable notes: integrator, warnings, fidelity caveats. */
  notes: string[];
}

export interface EngineAdapter {
  id: EngineId;
  name: string;
  /** Human description of what this adapter actually does today. */
  description: string;
  timingClass: TimingClass;
  supportedKinds: SimulationTaskKind[];
  availability(): AdapterAvailability;
  /**
   * Run a task. Must throw `EngineUnavailableError` when
   * availability().status === "unavailable" — never fabricate output.
   */
  run(
    model: SimModel,
    task: TaskRequirements,
    opts?: { seed?: number; maxFrames?: number },
  ): Promise<SimulationResult>;
}

export class EngineUnavailableError extends Error {
  readonly engine: EngineId;
  constructor(engine: EngineId, reason: string) {
    super(`Engine "${engine}" unavailable: ${reason}`);
    this.name = "EngineUnavailableError";
    this.engine = engine;
  }
}

// ---------------------------------------------------------------------------
// Models (curriculum scale)
// ---------------------------------------------------------------------------

export interface StateChannel {
  name: string;
  unit: string;
}

export interface SimModel {
  id: string;
  name: string;
  /** Names + units of every state vector slot. */
  stateLayout: StateChannel[];
  /** Initial state, aligned with stateLayout. */
  initialState: number[];
  /**
   * Reference-simulator step function: (t, state, dt) -> next state.
   * Only used by adapters that execute locally (reference). Native
   * engines consume their own scene format (not yet wired).
   */
  step?(t: number, state: number[], dt: number): number[];
}

// ---------------------------------------------------------------------------
// Reference model builders (real integrators, curriculum scale)
// ---------------------------------------------------------------------------

/** Double integrator: 1-D point mass under force input. State: [x, v]. */
export function pointMassModel(massKg = 1.0, forceN = 0): SimModel {
  return {
    id: "point_mass_1d",
    name: `1-D point mass (${massKg} kg)`,
    stateLayout: [
      { name: "position", unit: "m" },
      { name: "velocity", unit: "m/s" },
    ],
    initialState: [0, 0],
    step: (_t, s, dt) => {
      const a = forceN / massKg;
      const [x, v] = s;
      // Semi-implicit Euler — stable for the curriculum dt range.
      const vNext = v + a * dt;
      return [x + vNext * dt, vNext];
    },
  };
}

/** Pendulum: theta, omega. State: [theta_rad, omega_rad_s]. */
export function pendulumModel(lengthM = 0.5, gravity = 9.81, damping = 0.0): SimModel {
  return {
    id: "pendulum_1dof",
    name: `Simple pendulum (L=${lengthM} m)`,
    stateLayout: [
      { name: "theta", unit: "rad" },
      { name: "omega", unit: "rad/s" },
    ],
    initialState: [Math.PI / 4, 0],
    step: (_t, s, dt) => {
      const [theta, omega] = s;
      const alpha = -(gravity / lengthM) * Math.sin(theta) - damping * omega;
      const omegaNext = omega + alpha * dt;
      return [theta + omegaNext * dt, omegaNext];
    },
  };
}

// ---------------------------------------------------------------------------
// Built-in reference adapter (always available; deterministic)
// ---------------------------------------------------------------------------

class ReferenceAdapter implements EngineAdapter {
  readonly id: EngineId = "reference";
  readonly name = "Reference integrator";
  readonly description =
    "Deterministic semi-implicit Euler integrator for curriculum-scale models " +
    "(point mass, pendulum). Fidelity: teaching-grade, not a substitute for " +
    "MuJoCo/Isaac contact dynamics.";
  readonly timingClass: TimingClass = "not_applicable";
  readonly supportedKinds: SimulationTaskKind[] = ["kinematics", "control_loop"];

  availability(): AdapterAvailability {
    return { status: "available", detail: "bundled with @robotics/simulation-orchestrator" };
  }

  async run(
    model: SimModel,
    task: TaskRequirements,
    opts: { seed?: number; maxFrames?: number } = {},
  ): Promise<SimulationResult> {
    if (!model.step) {
      throw new EngineUnavailableError(
        "reference",
        `model "${model.id}" has no local step function`,
      );
    }
    if (!this.supportedKinds.includes(task.kind)) {
      throw new EngineUnavailableError(
        "reference",
        `task kind "${task.kind}" not in [${this.supportedKinds.join(", ")}]`,
      );
    }

    const started = performance.now();
    const dt = task.kind === "control_loop" ? 0.001 : 0.01;
    const maxFrames = opts.maxFrames ?? 1000;
    const frames: SimulationFrame[] = [];
    let state = [...model.initialState];
    let t = 0;
    const notes = [
      this.description,
      "timing class: not_applicable (deterministic offline integrator)",
    ];
    if (task.deterministic) {
      notes.push(
        opts.seed === undefined
          ? "deterministic requested: reference integrator is seedless-deterministic"
          : `deterministic requested: seed=${opts.seed} (accepted; reference model is seed-independent)`,
      );
    }

    for (let i = 0; i < maxFrames; i++) {
      frames.push({ t, state: [...state] });
      state = model.step(t, state, dt);
      t = Math.round((t + dt) * 1e6) / 1e6; // avoid float drift in frame stamps
      for (const v of state) {
        if (!Number.isFinite(v)) {
          notes.push(`diverged at t=${t}s (state contains non-finite values); stopped early`);
          return {
            engine: this.id,
            timingClass: this.timingClass,
            origin: "simulated",
            frames,
            steps: frames.length,
            dt,
            seeded: opts.seed !== undefined,
            seed: opts.seed,
            wallClockMs: performance.now() - started,
            notes,
          };
        }
      }
    }

    return {
      engine: this.id,
      timingClass: this.timingClass,
      origin: "simulated",
      frames,
      steps: frames.length,
      dt,
      seeded: opts.seed !== undefined,
      seed: opts.seed,
      wallClockMs: performance.now() - started,
      notes,
    };
  }
}

// ---------------------------------------------------------------------------
// Unwired native/engine adapters — honest placeholders
// ---------------------------------------------------------------------------

function unwired(
  id: EngineId,
  name: string,
  description: string,
  timingClass: TimingClass,
  supportedKinds: SimulationTaskKind[],
  reason: string,
): EngineAdapter {
  return {
    id,
    name,
    description,
    timingClass,
    supportedKinds,
    availability: () => ({ status: "unavailable", reason }),
    async run(): Promise<SimulationResult> {
      throw new EngineUnavailableError(id, reason);
    },
  };
}

const ADAPTERS: EngineAdapter[] = [
  new ReferenceAdapter(),
  unwired(
    "rapier",
    "Rapier (WASM)",
    "Browser/WASM rigid-body engine intended for interactive assembly checks.",
    "soft_realtime_browser",
    ["rigid_body_dynamics", "contact_rich"],
    "WASM binding not yet wired into the orchestrator (planned, Phase 5)",
  ),
  unwired(
    "mujoco",
    "MuJoCo",
    "High-fidelity contact dynamics via native worker process.",
    "native_best_effort",
    ["contact_rich", "rigid_body_dynamics", "control_loop", "learned_policy_rollout"],
    "native worker + MuJoCo install not present in this environment (adapter stub)",
  ),
  unwired(
    "gazebo",
    "Gazebo Sim",
    "Robot simulation with sensors and ROS 2 bridges.",
    "native_best_effort",
    ["rigid_body_dynamics", "sensor_ray_tracing", "control_loop"],
    "Gazebo not present in this environment (adapter stub)",
  ),
  unwired(
    "webots",
    "Webots",
    "Education-friendly robot simulator with built-in worlds.",
    "native_best_effort",
    ["rigid_body_dynamics", "sensor_ray_tracing"],
    "Webots not present in this environment (adapter stub)",
  ),
  unwired(
    "drake",
    "Drake",
    "Model-based design and analysis from TRI.",
    "offline_batch",
    ["rigid_body_dynamics", "control_loop"],
    "Drake not present in this environment (adapter stub)",
  ),
  unwired(
    "isaac_sim",
    "NVIDIA Isaac Sim",
    "GPU-accelerated synthetic data and policy rollout.",
    "offline_batch",
    ["sensor_ray_tracing", "contact_rich", "learned_policy_rollout"],
    "Isaac Sim requires NVIDIA GPU + install; not present (adapter stub)",
  ),
  unwired(
    "physx",
    "PhysX",
    "NVIDIA physics runtime via native bindings.",
    "native_best_effort",
    ["rigid_body_dynamics", "contact_rich"],
    "PhysX bindings not wired (adapter stub)",
  ),
];

// ---------------------------------------------------------------------------
// Orchestrator
// ---------------------------------------------------------------------------

export interface SelectionReason {
  engine: EngineId;
  score: number;
  /** Traceable, human-readable factors (positive and negative). */
  factors: string[];
}

/**
 * Rank adapters for a task. Pure and deterministic: same input, same
 * ranking. Unavailable engines are ranked last with an explicit factor,
 * never hidden — callers can see exactly why an engine was not chosen.
 */
export function selectEngine(
  task: TaskRequirements,
  adapters: readonly EngineAdapter[] = ADAPTERS,
): SelectionReason[] {
  const ranked = adapters.map((a): SelectionReason => {
    const factors: string[] = [];
    let score = 0;

    const avail = a.availability();
    if (avail.status === "available") {
      score += 50;
      factors.push(`available: ${avail.detail}`);
    } else {
      score -= 100;
      factors.push(`unavailable: ${avail.reason}`);
    }

    if (a.supportedKinds.includes(task.kind)) {
      score += 30;
      factors.push(`supports task kind "${task.kind}"`);
    } else {
      score -= 40;
      factors.push(`does not support task kind "${task.kind}"`);
    }

    if (task.browserPreferred) {
      if (a.timingClass === "soft_realtime_browser") {
        score += 15;
        factors.push("runs in browser (requested)");
      } else {
        score -= 10;
        factors.push("not browser-native (browser preferred)");
      }
    }

    if (task.deterministic) {
      if (a.id === "reference") {
        score += 10;
        factors.push("deterministic by construction");
      } else {
        factors.push("determinism depends on engine config (not guaranteed)");
      }
    }

    return { engine: a.id, score, factors };
  });

  ranked.sort((x, y) => y.score - x.score || x.engine.localeCompare(y.engine));
  return ranked;
}

export class SimulationOrchestrator {
  private readonly byId: Map<EngineId, EngineAdapter>;

  constructor(adapters: readonly EngineAdapter[] = ADAPTERS) {
    this.byId = new Map(adapters.map((a) => [a.id, a]));
  }

  list(): EngineAdapter[] {
    return [...this.byId.values()];
  }

  get(id: EngineId): EngineAdapter {
    const a = this.byId.get(id);
    if (!a) throw new EngineUnavailableError(id, "no such adapter registered");
    return a;
  }

  /** Best available engine for the task; throws if none can run it. */
  async run(
    model: SimModel,
    task: TaskRequirements,
    opts?: { seed?: number; maxFrames?: number; engine?: EngineId },
  ): Promise<{ result: SimulationResult; selection: SelectionReason[] }> {
    const selection = selectEngine(task, [...this.byId.values()]);
    const chosen = opts?.engine ?? selection.find((s) => s.score > 0)?.engine;
    if (!chosen) {
      throw new Error(
        `No available engine for task kind "${task.kind}". Ranking: ` +
          selection.map((s) => `${s.engine}(${s.score})`).join(", "),
      );
    }
    const adapter = this.get(chosen);
    const avail = adapter.availability();
    if (avail.status === "unavailable") {
      throw new EngineUnavailableError(chosen, avail.reason);
    }
    const result = await adapter.run(model, task, opts);
    return { result, selection };
  }
}

export const defaultOrchestrator = new SimulationOrchestrator();

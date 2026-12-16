/**
 * Lab Simulator — pure 3D wireframe projection + simulated bench telemetry.
 * Honest: this is a wireframe preview of the reference build and a synthetic
 * telemetry stream, not a CAD kernel or a physics engine. All values are
 * clearly labeled simulated.
 *
 * Single-file convention: matches the other @robotics/* packages.
 */

// --- Wireframe 3D (painter-sorted 2D projection) ---

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Box {
  id: string;
  label: string;
  center: Vec3;
  size: Vec3;
  color: string;
}

export interface WireModel {
  name: string;
  boxes: Box[];
}

/** Yaw about the Y axis (Z→X), fixed pitch tilt for depth cues. */
export function rotateY(v: Vec3, yaw: number): Vec3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    x: v.x * c + v.z * s,
    y: v.y,
    z: -v.x * s + v.z * c,
  };
}

/** Fixed-angle tilt (~22deg) so boxes recede into depth. */
export function tilt(v: Vec3): Vec3 {
  const pitch = (22 * Math.PI) / 180;
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  return {
    x: v.x,
    y: v.y * c - v.z * s,
    z: v.y * s + v.z * c,
  };
}

/**
 * Project to a 2D canvas point. `y` is flipped so down is positive.
 * Returns null-scale point plus a depth (larger = farther from viewer).
 */
export function project(
  v: Vec3,
  canvas: { width: number; height: number },
  scale = 1,
): { x: number; y: number; depth: number } {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  return {
    x: cx + v.x * scale,
    y: cy + v.y * scale,
    depth: v.z,
  };
}

export interface Face {
  id: string;
  boxId: string;
  points: Vec3[]; // 4 verts
  depth: number; // mean z — painter sort key
  shade: number; // 0..1 brightness cue (older faces darker)
}

function faceVerts(box: Box, face: "front" | "back" | "left" | "right" | "top" | "bottom"): Vec3[] {
  const { x, y, z } = box.center;
  const { x: sx, y: sy, z: sz } = box.size;
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  switch (face) {
    case "front":
      return [
        { x: x - hx, y: y - hy, z: z + hz },
        { x: x + hx, y: y - hy, z: z + hz },
        { x: x + hx, y: y + hy, z: z + hz },
        { x: x - hx, y: y + hy, z: z + hz },
      ];
    case "back":
      return [
        { x: x - hx, y: y - hy, z: z - hz },
        { x: x + hx, y: y - hy, z: z - hz },
        { x: x + hx, y: y + hy, z: z - hz },
        { x: x - hx, y: y + hy, z: z - hz },
      ];
    case "left":
      return [
        { x: x - hx, y: y - hy, z: z - hz },
        { x: x - hx, y: y - hy, z: z + hz },
        { x: x - hx, y: y + hy, z: z + hz },
        { x: x - hx, y: y + hy, z: z - hz },
      ];
    case "right":
      return [
        { x: x + hx, y: y - hy, z: z - hz },
        { x: x + hx, y: y - hy, z: z + hz },
        { x: x + hx, y: y + hy, z: z + hz },
        { x: x + hx, y: y + hy, z: z - hz },
      ];
    case "top":
      return [
        { x: x - hx, y: y - hy, z: z - hz },
        { x: x + hx, y: y - hy, z: z - hz },
        { x: x + hx, y: y - hy, z: z + hz },
        { x: x - hx, y: y - hy, z: z + hz },
      ];
    case "bottom":
      return [
        { x: x - hx, y: y + hy, z: z - hz },
        { x: x + hx, y: y + hy, z: z - hz },
        { x: x + hx, y: y + hy, z: z + hz },
        { x: x - hx, y: y + hy, z: z + hz },
      ];
  }
}

/**
 * All faces for a box, painter-sorted far→near by caller (see sortFaces).
 * Depth cue: farther faces are shaded darker.
 */
export function visibleFaces(box: Box, yaw: number): Face[] {
  const all = (["front", "back", "left", "right", "top", "bottom"] as const).map((f) => {
    const verts = faceVerts(box, f);
    const rotated = verts.map((v) => tilt(rotateY(v, yaw)));
    const depth = rotated.reduce((a, v) => a + v.z, 0) / rotated.length;
    const shade = Math.max(0.08, Math.min(1, 0.72 + depth * 0.045));
    return { id: `${box.id}-${f}`, boxId: box.id, points: rotated, depth, shade };
  });
  return all;
}

/** Full set of faces for a model, painter-sorted (far → near). */
export function facesForModel(model: WireModel, yaw: number): Face[] {
  return model.boxes.flatMap((b) => visibleFaces(b, yaw));
}

/**
 * Sort far faces first — painter's algorithm.
 */
export function sortFaces(faces: Face[]): Face[] {
  return [...faces].sort((a, b) => b.depth - a.depth);
}

export const REFERENCE_ASSEMBLY_3D: WireModel = {
  name: "Reference 2WD Robot Build",
  boxes: [
    { id: "chassis", label: "Chassis", center: { x: 0, y: 0.1, z: 0 }, size: { x: 4.6, y: 0.8, z: 3.2 }, color: "#2dd4bf" },
    { id: "battery", label: "LiPo 3S", center: { x: 0, y: 0.9, z: -0.4 }, size: { x: 2.6, y: 0.8, z: 1.6 }, color: "#f59e0b" },
    { id: "esp32", label: "ESP32", center: { x: -1.3, y: 0.85, z: 0.9 }, size: { x: 0.9, y: 0.2, z: 0.8 }, color: "#38bdf8" },
    { id: "motors", label: "Motors", center: { x: 0, y: 0.1, z: 1.15 }, size: { x: 3.6, y: 0.6, z: 0.7 }, color: "#f472b6" },
    { id: "wheel-left", label: "Wheel L", center: { x: -2.0, y: -0.6, z: 0.5 }, size: { x: 0.5, y: 1.3, z: 1.5 }, color: "#94a3b8" },
    { id: "wheel-right", label: "Wheel R", center: { x: 2.0, y: -0.6, z: 0.5 }, size: { x: 0.5, y: 1.3, z: 1.5 }, color: "#94a3b8" },
    { id: "camera", label: "Range sensor", center: { x: 1.4, y: 1.25, z: 1.0 }, size: { x: 0.7, y: 0.45, z: 0.7 }, color: "#a78bfa" },
  ],
};

// --- Simulated bench telemetry ---

export type FaultId = "none" | "overcurrent" | "short-battery" | "stalled-motor" | "overheating";

export const FAULT_IDS: readonly FaultId[] = [
  "none",
  "overcurrent",
  "short-battery",
  "stalled-motor",
  "overheating",
] as const;

export interface SimReading {
  /** Elapsed seconds since the run started. */
  t: number;
  /** mV -> V */
  busVoltage: number;
  motorCurrent: number;
  torque: number; // N·m
  temperature: number; // °C
  batterySoc: number; // %
  power: number; // W
  fault: FaultId;
  status: "ok" | "warning" | "fault";
}

export interface BenchState {
  t: number;
  busVoltage: number;
  motorCurrent: number;
  torque: number;
  temperature: number;
  batterySoc: number;
  fault: FaultId;
}

export function initialState(): BenchState {
  return {
    t: 0,
    busVoltage: 12.6, // nominal 3S 0% sag dropped a bit
    motorCurrent: 1.2,
    torque: 0.38,
    temperature: 24.5, // ambient-ish
    batterySoc: 84,
    fault: "none",
  };
}

/** Deterministic pseudo-noise: mulberry32-style. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Advance the bench by `dt` seconds under the active fault.
 * Pure: returns a fresh state; never mutates the input. `rng` is injectable
 * for tests (defaults to Math.random).
 */
export function nextReading(
  prev: BenchState,
  fault: FaultId,
  dt: number,
  rng: () => number = Math.random,
): { state: BenchState; frame: SimReading } {
  const t = prev.t + dt;
  const noise = () => (rng() - 0.5) * 2; // -1..1

  let busVoltage = 12.6 + noise() * 0.08;
  let motorCurrent = 1.2 + noise() * 0.15;
  let torque = 0.38 + noise() * 0.03;
  let temperature = 24.5 + noise() * 0.3;
  let batterySoc = prev.batterySoc;

  switch (fault) {
    case "overcurrent":
      busVoltage = 12.6 + noise() * 0.12;
      motorCurrent = 3.9 + noise() * 0.35;
      torque = 0.36 + noise() * 0.05;
      temperature = 24.5 + Math.min(22, t * 1.4) + noise() * 0.3;
      batterySoc = Math.max(0, batterySoc - dt * 0.15);
      break;
    case "short-battery":
      busVoltage = 3.2 + noise() * 0.2;
      motorCurrent = 0.6 + noise() * 0.1;
      torque = 0.32 + noise() * 0.05;
      temperature = 24.5 + noise() * 0.3;
      batterySoc = Math.max(0, batterySoc - dt * 1.2);
      break;
    case "stalled-motor":
      busVoltage = 12.6 + noise() * 0.08;
      motorCurrent = 2.9 + noise() * 0.25;
      torque = 0.02 + noise() * 0.02; // locked rotor — shoves current into heat
      temperature = 24.5 + Math.min(30, t * 1.9) + noise() * 0.3;
      batterySoc = Math.max(0, batterySoc - dt * 0.35);
      break;
    case "overheating":
      busVoltage = 12.6 + noise() * 0.1;
      motorCurrent = 1.2 + noise() * 0.15;
      torque = 0.30 + noise() * 0.03;
      temperature = 24.5 + Math.min(48, t * 4.6) + noise() * 0.2;
      batterySoc = Math.max(0, batterySoc - dt * 0.08);
      break;
    default:
      break;
  }

  const power = busVoltage * motorCurrent;
  const status: SimReading["status"] =
    fault !== "none" && batterySoc < 15 ? "fault" :
    fault !== "none" ? "warning" :
    temperature > 60 ? "fault" :
    temperature > 45 ? "warning" : "ok";

  const state: BenchState = {
    t,
    busVoltage,
    motorCurrent,
    torque,
    temperature,
    batterySoc,
    fault,
  };

  const frame: SimReading = {
    t,
    busVoltage,
    motorCurrent,
    torque,
    temperature,
    batterySoc,
    power,
    fault,
    status,
  };

  return { state, frame };
}

export const FAULT_LABELS: Record<FaultId, string> = {
  none: "Healthy bench",
  overcurrent: "Overcurrent",
  "short-battery": "Short battery",
  "stalled-motor": "Stalled motor",
  overheating: "Overheating",
};

/** Which fault is most likely to produce this frame? Rule-based diagnosis. */
export function diagnoseFault(frame: SimReading, picked: FaultId): {
  correct: boolean;
  explanation: string;
} {
  const correct = picked === frame.fault;
  const reason =
    frame.fault === "none"
      ? "Bench is healthy — no fault injected."
      : frame.fault === "overcurrent"
        ? "Current is far above nominal while voltage holds — locked-in current, not a voltage sag."
        : frame.fault === "short-battery"
          ? "Bus voltage collapsed toward 3V — a shorted cell, not just a motor problem."
          : frame.fault === "stalled-motor"
            ? "Current is high but torque is ~zero — the motor is stalled, not over-loaded."
            : "Temperature climbs steadily while torque sags — thermal runaway.";

  return {
    correct,
    explanation: correct
      ? `Correct — ${FAULT_LABELS[frame.fault]} is the active fault. ${reason}`
      : `Not that one — the active fault is ${FAULT_LABELS[frame.fault]}. ${reason}`,
  };
}

// ---------------------------------------------------------------------------
// Assembly Studio — schematic 3D layout of a user-built assembly (deterministic).
// ---------------------------------------------------------------------------

/** One placed part on the Studio build sheet. */
export interface SchematicPlacement {
  /** Role slot of the part (board / driver / motor / sensor / power / mobility / chassis / other). */
  slot: string;
  /** Human label (part name) used for the box label. */
  label: string;
}

const SCHEMATIC_BOX: Record<string, { center: Vec3; size: Vec3; color: string }> = {
  board: { center: { x: -1.25, y: 0.95, z: 0.62 }, size: { x: 0.95, y: 0.16, z: 0.8 }, color: "#38bdf8" },
  driver: { center: { x: 1.35, y: 0.72, z: 0.42 }, size: { x: 0.9, y: 0.26, z: 0.6 }, color: "#34d399" },
  motor: { center: { x: 0, y: 0.05, z: -0.15 }, size: { x: 0.72, y: 0.52, z: 0.72 }, color: "#f472b6" },
  sensor: { center: { x: 1.15, y: 0.55, z: 0.35 }, size: { x: 0.55, y: 0.36, z: 0.45 }, color: "#a78bfa" },
  power: { center: { x: 0, y: 0.85, z: -0.78 }, size: { x: 2.3, y: 0.7, z: 1.45 }, color: "#f59e0b" },
  mobility: { center: { x: 0, y: -0.6, z: 0.4 }, size: { x: 0.45, y: 1.15, z: 1.35 }, color: "#94a3b8" },
  chassis: { center: { x: 0, y: 0.1, z: 0 }, size: { x: 4.4, y: 0.8, z: 3.2 }, color: "#2dd4bf" },
  other: { center: { x: 0, y: 0.6, z: -0.95 }, size: { x: 0.9, y: 0.32, z: 0.9 }, color: "#94a3b8" },
};

/**
 * Derive the schematic 3D box layout for a Studio assembly.
 *
 * Honesty contract: this is a SCHEMATIC layout for visual feedback — positions
 * and sizes are documented schematic-style, NOT to scale, NOT a CAD model.
 * Pure + deterministic; no randomness.
 *
 * - Motors/wheels alternate left/right rows by placement index.
 * - Sensors spread along +z.
 * - Boards stack vertically by index.
 */
export function schematicBoxesForAssembly(placements: SchematicPlacement[]): {
  model: WireModel;
} {
  const perSlot = new Map<string, number>();
  const boxes: Box[] = [];
  for (const p of placements) {
    const idx = perSlot.get(p.slot) ?? 0;
    perSlot.set(p.slot, idx + 1);
    const spec = SCHEMATIC_BOX[p.slot] ?? SCHEMATIC_BOX.other;
    let center = { ...spec.center };
    if (p.slot === "motor" || p.slot === "mobility") {
      // alternate left/right rows
      center.x = idx % 2 === 0 ? -1.35 : 1.35;
    } else if (p.slot === "sensor") {
      center.x = spec.center.x + idx * 0.62;
    } else if (p.slot === "board") {
      center.x = spec.center.x + idx * 1.05;
      center.y = spec.center.y + idx * 0.32;
    } else {
      center.x = spec.center.x + idx * 1.05;
    }
    boxes.push({
      id: `${p.slot}-${idx}`,
      label: p.label,
      center,
      size: { ...spec.size },
      color: spec.color,
    });
  }
  return {
    model: {
      name: "Studio Build (schematic)",
      boxes,
    },
  };
}

/**
 * robotics-core — shared engineering primitives: units, math, domain errors.
 * Pure functions only; no I/O.
 */

export class RoboticsError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "RoboticsError";
  }
}

// --- Electrical -------------------------------------------------------------

/** Electrical power P = V · I (watts). */
export function electricPower(voltageV: number, currentA: number): number {
  return voltageV * currentA;
}

/** Joule heating in a conductor: P = I² · R (watts). */
export function resistiveLoss(currentA: number, resistanceOhm: number): number {
  return currentA * currentA * resistanceOhm;
}

/** Battery runtime estimate: capacity(Wh) / load(W), hours. */
export function batteryRuntimeHours(capacityWh: number, loadW: number): number {
  if (loadW <= 0) throw new RoboticsError("INVALID_LOAD", "load must be > 0 W");
  return capacityWh / loadW;
}

// --- Mechanical -------------------------------------------------------------

/** Wheel linear speed: v = ω · r. rpm → m/s given wheel radius in metres. */
export function wheelLinearSpeed(rpm: number, radiusM: number): number {
  return (rpm * 2 * Math.PI * radiusM) / 60;
}

/** Torque from force at radius: τ = F · r (N·m). */
export function torqueFromForce(forceN: number, radiusM: number): number {
  return forceN * radiusM;
}

/** Gear reduction output torque: τ_out = τ_in · ratio · efficiency. */
export function outputTorque(inputTorqueNm: number, ratio: number, efficiency = 1): number {
  if (ratio <= 0) throw new RoboticsError("INVALID_RATIO", "gear ratio must be > 0");
  if (efficiency <= 0 || efficiency > 1) {
    throw new RoboticsError("INVALID_EFFICIENCY", "efficiency must be in (0, 1]");
  }
  return inputTorqueNm * ratio * efficiency;
}

/** Gear reduction output speed: n_out = n_in / ratio. */
export function outputRpm(inputRpm: number, ratio: number): number {
  if (ratio <= 0) throw new RoboticsError("INVALID_RATIO", "gear ratio must be > 0");
  return inputRpm / ratio;
}

/** Payload margin: positive when capacity exceeds demand. */
export function payloadMargin(capacityKg: number, demandKg: number): number {
  return capacityKg - demandKg;
}

// --- Geometry ---------------------------------------------------------------

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function vec3Add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vec3Norm(a: Vec3): number {
  return Math.hypot(a.x, a.y, a.z);
}

export function vec3Distance(a: Vec3, b: Vec3): number {
  return vec3Norm({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
}

/** AABB overlap test used by collision checks. */
export function aabbOverlap(
  a: { min: Vec3; max: Vec3 },
  b: { min: Vec3; max: Vec3 },
): boolean {
  return (
    a.min.x <= b.max.x &&
    a.max.x >= b.min.x &&
    a.min.y <= b.max.y &&
    a.max.y >= b.min.y &&
    a.min.z <= b.max.z &&
    a.max.z >= b.min.z
  );
}

// --- Units ------------------------------------------------------------------

const MM_PER_INCH = 25.4;
const LBS_TO_KG = 0.45359237;
const OZ_TO_G = 28.349523125;

export const units = {
  inchToMm: (v: number) => v * MM_PER_INCH,
  mmToInch: (v: number) => v / MM_PER_INCH,
  lbsToKg: (v: number) => v * LBS_TO_KG,
  kgToLbs: (v: number) => v / LBS_TO_KG,
  ozToGrams: (v: number) => v * OZ_TO_G,
  rpmToRadPerS: (v: number) => (v * 2 * Math.PI) / 60,
  radPerSToRpm: (v: number) => (v * 60) / (2 * Math.PI),
  voltToLogicLevel: (v: number) => Math.round(v * 10) / 10,
};

// --- ID helpers -------------------------------------------------------------

/** Monotonic-ish ULID-like id without dependencies (not crypto-random). */
export function makeId(prefix: string): string {
  const t = Date.now().toString(36).padStart(9, "0");
  const r = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${t}${r}`;
}

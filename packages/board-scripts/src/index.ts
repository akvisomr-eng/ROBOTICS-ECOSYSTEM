/**
 * board-scripts — deterministic per-board script generator for the Assembly Studio.
 *
 * The "AI" in this product is a deterministic, rule-based generator — no LLM
 * and no network calls (standing constraint). It composes a DRAFT code snippet
 * appropriate to the selected board, using the placed parts (motors, sensors,
 * power, drivers) and the intent compiled from free text. The draft is for
 * human review only: it is never executed, and no pin assignment is treated as
 * verified without an explicit per-board spec. Every output carries the
 * `deterministic-generator` provenance tag and a draft warning.
 *
 * Supported boards — arduino-family (Arduino C++ sketch):
 *   ESP32-WROOM-32, ESP32-S3 devkit, Arduino Uno R3 / Nano / Mega 2560,
 *   STM32F103 Blue Pill, Teensy 4.1, NodeMCU ESP8266, Feather NRF52840.
 * Supported boards — micropython-family (MicroPython draft):
 *   Raspberry Pi Pico W (MicroPython), Raspberry Pi Zero 2 W / Pi 5
 *   (Python draft — system-level placeholders, not verified MicroPython).
 *
 * Boards with no verified draft (BeagleBone Black, Jetson Nano) are rejected —
 * honestly, not approximated.
 */

import type { Assembly, Component } from "@robotics/shared-types";
import type { PartsCatalog } from "@robotics/parts-catalog";
import { studioSlotForCategory } from "@robotics/robot-builder";
import { RoboticsError } from "@robotics/robotics-core";

// ---------------------------------------------------------------------------
// Board specs
// ---------------------------------------------------------------------------

export type ScriptFamily = "arduino" | "micropython";

export interface BoardBoardSpec {
  family: ScriptFamily;
  /** Target language label shown to the user, e.g. "Arduino sketch (C++)". */
  target: string;
  /** Recommended file name for the draft, e.g. "sketch.ino". */
  fileName: string;
  /** Declared language for UI display. */
  language: "cpp" | "python";
  /** Draft PWM pin assignments (null = not pin-verified for this board). */
  pwm: string[] | null;
  /** Draft I2C assignments (null = not pin-verified for this board). */
  i2c: { scl: string; sda: string } | null;
  /** Honest note shown to the user about this board. */
  note: string;
}

export const BOARD_SPECS: Record<string, BoardBoardSpec> = {
  "rc:comp:esp32-wroom-32": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: ["GPIO25", "GPIO26", "GPIO27", "GPIO32"],
    i2c: { scl: "GPIO22", sda: "GPIO21" },
    note: "ESP32 Arduino core. Default I2C pins are SDA=GPIO21 / SCL=GPIO22.",
  },
  "rc:comp:esp32-s3-devkitc-1": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: ["GPIO18", "GPIO19"],
    i2c: null,
    note: "ESP32-S3 Arduino core. Verify I2C pins against the dev kit datasheet before use.",
  },
  "rc:comp:arduino-uno-r3": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: ["D9", "D10", "D11"],
    i2c: { scl: "A5", sda: "A4" },
    note: "AVR Uno — I2C on A4/A5; 5V logic.",
  },
  "rc:comp:arduino-nano": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: ["D9", "D10", "D11"],
    i2c: { scl: "A5", sda: "A4" },
    note: "AVR Nano — I2C on A4/A5; 5V logic.",
  },
  "rc:comp:arduino-mega-2560": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: ["D2", "D4", "D6", "D9", "D10", "D11"],
    i2c: { scl: "D21", sda: "D20" },
    note: "AVR Mega — I2C on D20/D21.",
  },
  "rc:comp:stm32f103-blue-pill": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: ["PA6", "PA7", "PA0"],
    i2c: { scl: "PB8", sda: "PB9" },
    note: "STM32 Blue Pill — 3.3V logic; verify PWM pins on the dev kit breakout.",
  },
  "rc:comp:teensy-41": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: ["D2", "D3", "D4", "D5"],
    i2c: { scl: "D21", sda: "D22" },
    note: "Teensy 4.1 — 3.3V logic; verify pin map against PJRC docs.",
  },
  "rc:comp:nodemcu-esp8266": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: null,
    i2c: { scl: "D1", sda: "D2" },
    note: "ESP8266 has limited PWM channels — not pin-verified here. Do not drive motors directly from this board.",
  },
  "rc:comp:feather-nrf52840": {
    family: "arduino",
    target: "Arduino sketch (C++)",
    fileName: "sketch.ino",
    language: "cpp",
    pwm: null,
    i2c: null,
    note: "Feather NRF52840 — pin map for this family is not pin-verified in this draft; verify against PJRC docs.",
  },
  "rc:comp:raspberry-pi-pico-w": {
    family: "micropython",
    target: "MicroPython",
    fileName: "main.py",
    language: "python",
    pwm: ["GP15", "GP16", "GP17", "GP18"],
    i2c: { scl: "GP5", sda: "GP4" },
    note: "RP2040 — MicroPython (or CircuitPython) is recommended. 3.3V logic.",
  },
  "rc:comp:raspberry-pi-zero-2-w": {
    family: "micropython",
    target: "Python (draft — system level)",
    fileName: "main.py",
    language: "python",
    pwm: null,
    i2c: { scl: "GPIO3", sda: "GPIO2" },
    note: "Raspberry Pi Zero 2 W — Linux SBC; this is a draft orchestration script, not a verified MicroPython program.",
  },
  "rc:comp:raspberry-pi-5": {
    family: "micropython",
    target: "Python (draft — system level)",
    fileName: "main.py",
    language: "python",
    pwm: null,
    i2c: { scl: "GPIO3", sda: "GPIO2" },
    note: "Raspberry Pi 5 — Linux SBC; this is a draft orchestration script, not a verified MicroPython program.",
  },
};

export interface BoardBoardSpecExport extends BoardBoardSpec {
  id: string;
}

export function boardsWithScriptSupport(catalog: PartsCatalog): BoardBoardSpecExport[] {
  const boards: BoardBoardSpecExport[] = [];
  for (const id of Object.keys(BOARD_SPECS)) {
    const c = catalog.get(id);
    if (c) boards.push({ id, ...BOARD_SPECS[id] });
  }
  return boards;
}

export function scriptFamilyForPart(component: Component | undefined): ScriptFamily | null {
  if (!component) return null;
  const spec = BOARD_SPECS[component.id];
  return spec ? spec.family : null;
}

// ---------------------------------------------------------------------------
// Draft generation
// ---------------------------------------------------------------------------

export interface AssemblyScriptInput {
  /** Catalog id of the board being used (must exist in catalog). */
  boardId: string;
  /** All placements on the build sheet (board included). */
  parts: Array<{ instanceId: string; componentId: string }>;
  /** Free-text intent from the user (what the robot should do). */
  intentText: string;
  /** Optional compiled workflow result (from command-library). */
  compiled?: {
    templateId?: string;
    steps?: Array<{ action: string; params: Record<string, unknown> }>;
    assumptions?: string[];
    approved?: boolean;
  } | null;
  /** The derived assembly (for honest stats). */
  assembly?: Assembly;
}

export interface GeneratedPin {
  /** Role label: "motor_pwm" / "i2c_scl" / "i2c_sda" / "power". */
  role: string;
  /** Draft pin/value as a string. */
  pin: string;
  /** Human-readable note. */
  note: string;
}

export interface AssemblyScriptDraft {
  boardId: string;
  boardName: string;
  family: ScriptFamily;
  language: "cpp" | "python";
  target: string;
  fileName: string;
  /** The draft source. */
  code: string;
  /** Pin assignment table (draft). */
  pins: GeneratedPin[];
  /** Board spec note (honest). */
  boardNote: string;
  /** Honest assumptions driving the draft. */
  assumptions: string[];
  /** Warnings the user must read before building. */
  warnings: string[];
  /** Stats derived from the assembly. */
  stats: { components: number; motors: number; sensors: number; power: number; drivers: number; joints: number; nets: number };
  /** The compiled-intent steps (raw actions), empty when no template matched. */
  intentSteps: string[];
  /** Provenance tag. */
  provenance: "deterministic-generator";
}

/** Pinnable accumulator for the pin assignment table. */
function pin(role: string, pin: string, note: string): GeneratedPin {
  return { role, pin, note };
}

export function generateAssemblyScript(input: AssemblyScriptInput, catalog: PartsCatalog): AssemblyScriptDraft {
  const board = catalog.get(input.boardId);
  if (!board) {
    throw new RoboticsError("BOARD_NOT_FOUND", `no board ${input.boardId} in catalog`);
  }
  const spec = BOARD_SPECS[input.boardId];
  if (!spec) {
    throw new RoboticsError(
      "BOARD_NOT_SUPPORTED",
      `no script generator for board ${input.boardId} — unsupported board`,
    );
  }

  const parts = input.parts;
  const slots = parts.map((p) => {
    const c = catalog.get(p.componentId);
    return c ? studioSlotForCategory(c.metadata.category) : "other";
  });
  const boardSlots = slots.filter((s) => s === "board").length;
  const motorCount = slots.filter((s) => s === "motor").length;
  const sensorCount = slots.filter((s) => s === "sensor").length;
  const powerCount = slots.filter((s) => s === "power").length;
  const driverCount = slots.filter((s) => s === "driver").length;

  const warnings: string[] = [];
  const assumptions: string[] = [];

  if (motorCount > 0 && spec.pwm === null) {
    warnings.push(`${motorCount} motor(s) placed, but PWM pins for ${board.name} are not pin-verified in this draft — verify the pin map before driving anything.`);
  }
  if (spec.pwm === null && motorCount === 0) {
    warnings.push(`${board.name}: no pin-verified PWM draft — motor drive is not verifiable from this generator.`);
  }
  if (spec.i2c === null) {
    warnings.push(`I2C pins for ${board.name} are not pin-verified in this draft — verify against the board documentation before wiring sensors.`);
  }
  if (powerCount > 0 && powerCount < 1) warnings.push("Unexpected power state.");
  if (motorCount > 0 && driverCount === 0 && powerCount === 0) {
    warnings.push("Motors placed without any power source — this build cannot run.");
  }
  if (motorCount > 0 && driverCount === 0) {
    warnings.push("Motors placed without a motor driver — mechanical energy is not routed to the motors.");
  }
  if (sensorCount > 0 && spec.i2c === null) {
    warnings.push("Sensors placed, but I2C for this board is not pin-verified — attach sensors only after verifying the bus.");
  }
  if (!input.compiled) {
    const intent = input.intentText.trim();
    if (intent) {
      assumptions.push(`No workflow template matched the intent — the text is logged as a comment only and is not a verified action.`);
    }
  }
  if (input.compiled?.assumptions) {
    assumptions.push(...input.compiled.assumptions);
  }
  if (input.compiled && !input.compiled.approved) {
    warnings.push("The safety gate rejected this intent (or a template constraint) — do not execute.");
  }
  if (boardSlots > 1) {
    warnings.push("More than one board placed — the script targets the first-placed board only.");
  }
  if (boardSlots < 1) {
    throw new RoboticsError("NO_BOARD_PLACED", "no board placed on the build sheet yet");
  }

  // Pin assignment table (draft)
  const pins: GeneratedPin[] = [];
  if (spec.pwm && motorCount > 0) {
    for (let i = 0; i < Math.min(motorCount, spec.pwm.length); i++) {
      pins.push(pin("motor_pwm", spec.pwm[i], `draft motor ${i + 1} PWM output — verify against the board documentation`));
    }
    if (motorCount > spec.pwm.length) {
      pins.push(pin("motor_pwm", "—", `motor ${spec.pwm.length + 1}+: no verified PWM channel available — add a driver`));
    }
  }
  if (spec.i2c && sensorCount > 0) {
    pins.push(pin("i2c_sda", spec.i2c.sda, "draft I2C data — verify pin map"));
    pins.push(pin("i2c_scl", spec.i2c.scl, "draft I2C clock — verify pin map"));
  }
  const battery = parts
    .map((p) => catalog.get(p.componentId))
    .find((c) => c && studioSlotForCategory(c.metadata.category) === "power");
  if (battery?.electrical?.voltageMax) {
    pins.push(pin("power", `${battery.electrical.voltageMax.toFixed(1)} V max (datasheet)`, "battery rail — verify regulation before driving the board"));
  }

  // Assembled assembly stats (honest)
  const stats = {
    components: parts.length,
    motors: motorCount,
    sensors: sensorCount,
    power: powerCount,
    drivers: driverCount,
    joints: input.assembly?.joints.length ?? 0,
    nets: input.assembly?.nets.length ?? 0,
  };

  // Intent steps
  const intentSteps = input.compiled?.steps
    ? input.compiled.steps.map((s) => `${s.action}${Object.keys(s.params ?? {}).length ? ` (${Object.entries(s.params).map(([k, v]) => `${k}=${v}`).join(", ")})` : ""}`)
    : [];

  // Code generation
  const isArduino = spec.family === "arduino";
  const code = isArduino
    ? renderArduinoSketch(board.name, input.boardId, spec, pins, input.intentText, intentSteps, battery)
    : renderPythonDraft(board.name, input.boardId, spec, pins, input.intentText, intentSteps, battery);

  return {
    boardId: input.boardId,
    boardName: board.name,
    family: spec.family,
    language: spec.language,
    target: spec.target,
    fileName: spec.fileName,
    code,
    pins,
    boardNote: spec.note,
    assumptions,
    warnings,
    stats,
    intentSteps,
    provenance: "deterministic-generator",
  };
}

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

function headerComment(title: string, boardName: string, boardId: string, target: string, fileName?: string) {
  return [
    `/*`,
    ` * ${title}`,
    ` * File: ${fileName ?? "sketch"}`,
    ` * Board: ${boardName} (${boardId}) — ${target}`,
    ` * Draft by the Assembly Studio — DETERMINISTIC, NOT VERIFIED ON HARDWARE.`,
    ` * Review, verify pins against the board documentation, and test on hardware`,
    ` * before building anything. This is a draft for review, not a shipped artifact.`,
    ` */`,
  ].join("\n");
}

function renderArduinoSketch(
  boardName: string,
  boardId: string,
  spec: BoardBoardSpec,
  pins: GeneratedPin[],
  intentText: string,
  intentStepsText: string[],
  battery: Component | undefined,
): string {
  const pwm = spec.pwm ?? [];
  const nMotors = pins.filter((p) => p.role === "motor_pwm" && p.pin !== "—").length;
  const motorPins = pwm.slice(0, nMotors);
  const batteryNote = battery?.electrical?.voltageMax
    ? `Battery rail: ~${battery.electrical.voltageMax.toFixed(1)} V max (datasheet) — verify regulation before powering the board.`
    : "No battery on the build sheet — the generated sketch cannot run.";

  const defines: string[] = [];
  for (let i = 0; i < motorPins.length; i++) {
    defines.push(`#define MOTOR_${i + 1}_PWM_PIN ${toArduinoPin(motorPins[i])}   // draft PWM pin — verify`);
  }
  const motorCalls = motorPins
    .map((_, i) => `  analogWrite(MOTOR_${i + 1}_PWM_PIN, 0);  // ${i + 1} — set to 0 as an honest no-drive default`)
    .join("\n");

  const ledLine = i2cPins(spec) ? `  Wire.begin();  // default pins — verify against datasheet (SCL=${spec.i2c?.scl ?? "TBD"} SDA=${spec.i2c?.sda ?? "TBD"})` : "";

  const stepsBlock = intentStepsText.length
    ? intentStepsText.map((s, i) => `  // intent step ${i + 1}: ${s}`).join("\n")
    : intentText.trim()
      ? `  // intent (free text — not compiled): "${intentText.trim()}"`
      : "  // no intent given — sketch runs setup() and no-op loop()";

  const body = [
    headerComment("Generated sketch", boardName, boardId, spec.target, spec.fileName),
    `\n#include <Wire.h>`,
    ``,
    `// ── Pin assignments (DRAFT — verify against the board documentation) ──`,
    ...defines,
    ``,
    `// ${batteryNote}`,
    ``,
    `void setup() {`,
    motorPins.map((_, i) => `  pinMode(MOTOR_${i + 1}_PWM_PIN, OUTPUT);`).join("\n"),
    `  Serial.begin(115200);`,
    ledLine,
    `}`,
    ``,
    `void loop() {`,
    `  // ── Intent (draft): "${intentText.trim() || "(none)"}" ──`,
    stepsBlock,
    ``,
    `  ${motorCalls}`,
    ``,
    `  delay(100);`,
    `}`,
  ];

  return body.join("\n");
}

function toArduinoPin(pin: string): string {
  // Strip the "GPIO" prefix for ESP32-style pins; keep AVR names as-is.
  const m = pin.match(/^GPIO(\d+)$/);
  return m ? m[1] : pin;
}

function i2cPins(spec: BoardBoardSpec) {
  return spec.i2c !== null;
}

function renderPythonDraft(
  boardName: string,
  boardId: string,
  spec: BoardBoardSpec,
  pins: GeneratedPin[],
  intentText: string,
  intentStepsText: string[],
  battery: Component | undefined,
): string {
  const isPico = spec.family === "micropython" && boardId.includes("pico");
  const motorPins = pins.filter((p) => p.role === "motor_pwm" && p.pin !== "—").map((p) => p.pin);
  const nMotors = motorPins.length;
  const batteryNote = battery?.electrical?.voltageMax
    ? `Battery rail: ~${battery.electrical.voltageMax.toFixed(1)} V max (datasheet) — verify regulation before powering the board.`
    : "No battery on the build sheet — the generated script cannot run.";

  if (!isPico) {
    // system-level Python draft (Pi zero 2 W / Pi 5) — no machine.* pins
    const steps = intentStepsText.length
      ? intentStepsText.map((s, i) => `# intent step ${i + 1}: ${s}`).join("\n")
      : intentText.trim()
        ? `# intent (free text — not compiled): "${intentText.trim()}"`
        : "# no intent given — script runs main() and exits";
    return [
      headerComment("Generated script", boardName, boardId, spec.target, spec.fileName),
      `\n#!/usr/bin/env python3`,
      `# Draft — NOT verified against hardware.`,
      ``,
      `# ${batteryNote}`,
      ``,
      `def main():`,
      `    # Intent (draft): "${intentText.trim() || "(none)"}"`,
      steps,
      ``,
      `    # Pin assignment for ${boardName} is not pin-verified in this draft — see boardNote.`,
      `    pass`,
      ``,
      `if __name__ == "__main__":`,
      `    main()`,
    ].join("\n");
  }

  // MicroPython (RP2040)
  const pwmPins = spec.pwm ?? [];
  const steps = intentStepsText.length
    ? intentStepsText.map((s, i) => `  # intent step ${i + 1}: ${s}`).join("\n")
    : intentText.trim()
      ? `  # intent (free text — not compiled): "${intentText.trim()}"`
      : "  # no intent given — motor pins left in idle state";
  const usesMachine = true;
  const imports = usesMachine ? "from machine import Pin\n" : "";
  const defines = motorPins
    .map((p, i) => `motor_${i + 1}_pwm = Pin("${p}", Pin.OUT)  # draft — verify against datasheet`)
    .join("\n");
  const i2cBlock = spec.i2c
    ? `# I2C bus (draft): SDA=${spec.i2c.sda} SCL=${spec.i2c.scl} — verify against datasheet\n`
    : "# I2C not pin-verified for this board — verify against the datasheet\n";
  const i2cWire = spec.i2c
    ? `from machine import Pin, I2C\n# I2C bus is expected on SDA=${spec.i2c.sda} SCL=${spec.i2c.scl} — verify before connecting sensors\n`
    : "from machine import Pin\n";
  const motorLoop = motorPins
    .map((_, i) => `  motor_${i + 1}_pwm.value(0)  # ${i + 1} — set to 0 as an honest no-drive default`)
    .join("\n");

  return [
    headerComment("Generated script", boardName, boardId, spec.target, spec.fileName),
    `\n${i2cWire}`,
    `# ${batteryNote}`,
    ``,
    defines,
    ``,
    `${i2cBlock}`,
    `def main():`,
    `    # Intent (draft): "${intentText.trim() || "(none)"}"`,
    steps,
    ``,
    `    ${motorLoop}`,
    ``,
    `if __name__ == "__main__":`,
    `    main()`,
  ].join("\n");
}

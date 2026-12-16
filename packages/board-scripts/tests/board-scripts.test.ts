import { describe, it, expect } from "vitest";
import {
  BOARD_SPECS,
  boardsWithScriptSupport,
  scriptFamilyForPart,
  generateAssemblyScript,
  type AssemblyScriptInput,
} from "@robotics/board-scripts";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import { buildStudioAssembly, validateAssembly, studioSlotForCategory } from "@robotics/robot-builder";
import { RoboticsError } from "@robotics/robotics-core";

const catalog = buildSeedCatalog();

const TWO_MOTORS = [
  { instanceId: "mcu-1", componentId: "rc:comp:esp32-wroom-32" },
  { instanceId: "drv-1", componentId: "rc:comp:tb6612fng-driver" },
  { instanceId: "bat-1", componentId: "rc:comp:lipo-3s-5200" },
  { instanceId: "motor-1", componentId: "rc:comp:nema17-42bygh" },
  { instanceId: "motor-2", componentId: "rc:comp:nema17-42bygh" },
  { instanceId: "imu-1", componentId: "rc:comp:mpu6050-imu" },
];

function baseInput(overrides: Partial<AssemblyScriptInput> = {}): AssemblyScriptInput {
  return {
    boardId: "rc:comp:esp32-wroom-32",
    parts: TWO_MOTORS,
    intentText: "move forward 1 m",
    compiled: {
      templateId: "wf:move_forward",
      steps: [{ action: "motor.set_velocity", params: { velocity_pct: 30 } }],
      assumptions: ["Parsed distance=1 from the command."],
      approved: true,
    },
    assembly: buildStudioAssembly({ placements: TWO_MOTORS, catalog }),
    ...overrides,
  };
}

describe("board-scripts", () => {
  it("resolves the family for every supported board", () => {
    expect(scriptFamilyForPart(catalog.require("rc:comp:esp32-wroom-32"))).toBe("arduino");
    expect(scriptFamilyForPart(catalog.require("rc:comp:arduino-uno-r3"))).toBe("arduino");
    expect(scriptFamilyForPart(catalog.require("rc:comp:raspberry-pi-pico-w"))).toBe("micropython");
    expect(scriptFamilyForPart(catalog.require("rc:comp:raspberry-pi-5"))).toBe("micropython");
  });

  it("rejects boards with no verified draft", () => {
    expect(scriptFamilyForPart(catalog.require("rc:comp:beaglebone-black"))).toBeNull();
    expect(scriptFamilyForPart(catalog.require("rc:comp:jetson-nano-devkit"))).toBeNull();
  });

  it("lists script-supported boards, only those in the catalog + specs", () => {
    const supported = boardsWithScriptSupport(catalog);
    expect(supported.length).toBeGreaterThanOrEqual(11);
    const ids = supported.map((b) => b.id);
    expect(ids).toContain("rc:comp:esp32-wroom-32");
    expect(ids).toContain("rc:comp:raspberry-pi-pico-w");
    expect(ids).not.toContain("rc:comp:beaglebone-black");
    expect(ids).not.toContain("rc:comp:jetson-nano-devkit");
  });

  it("generates an Arduino draft deterministically", () => {
    const a = generateAssemblyScript(baseInput(), catalog);
    const b = generateAssemblyScript(baseInput(), catalog);
    expect(a).toEqual(b);
    expect(a.family).toBe("arduino");
    expect(a.language).toBe("cpp");
    expect(a.fileName).toBe("sketch.ino");
    expect(a.target).toMatch(/Arduino/i);
    expect(a.code).toContain("ESP32-WROOM-32");
    expect(a.code).toContain("setup");
    expect(a.code).toContain("loop");
    expect(a.code).toMatch(/DRAFT|draft/i);
    expect(a.pins.length).toBeGreaterThan(0);
    expect(a.pins.some((p) => p.role === "motor_pwm")).toBe(true);
    expect(a.pins.some((p) => p.role === "i2c_sda")).toBe(true);
    expect(a.provenance).toBe("deterministic-generator");
  });

  it("derives honest stats from the assembly", () => {
    const d = generateAssemblyScript(baseInput(), catalog);
    expect(d.stats.components).toBe(6);
    expect(d.stats.motors).toBe(2);
    expect(d.stats.power).toBe(1);
    expect(d.stats.drivers).toBe(1);
    expect(d.stats.sensors).toBe(1);
  });

  it("generates a MicroPython draft for the Pi Pico W", () => {
    const picoParts = [
      { instanceId: "mcu-1", componentId: "rc:comp:raspberry-pi-pico-w" },
      { instanceId: "motor-1", componentId: "rc:comp:nema17-42bygh" },
      { instanceId: "bat-1", componentId: "rc:comp:lipo-3s-5200" },
    ];
    const d = generateAssemblyScript(
      baseInput({ boardId: "rc:comp:raspberry-pi-pico-w", parts: picoParts, assembly: buildStudioAssembly({ placements: picoParts, catalog }) }),
      catalog,
    );
    expect(d.family).toBe("micropython");
    expect(d.fileName).toBe("main.py");
    expect(d.code).toContain("from machine import");
    expect(d.code).toContain("main.py");
    expect(d.code).toContain("GP15"); // draft PWM pin
    expect(d.code).toContain("GP5"); // draft I2C SCL
  });

  it("generates a system-level Python draft for the Raspberry Pi 5 (honest label)", () => {
    const rpiParts = [
      { instanceId: "mcu-1", componentId: "rc:comp:raspberry-pi-5" },
      { instanceId: "motor-1", componentId: "rc:comp:rs-550-motor" },
    ];
    const d = generateAssemblyScript(
      baseInput({ boardId: "rc:comp:raspberry-pi-5", parts: rpiParts, assembly: buildStudioAssembly({ placements: rpiParts, catalog }) }),
      catalog,
    );
    expect(d.family).toBe("micropython");
    expect(d.fileName).toBe("main.py");
    // system-level Python — no machine.Pin in the draft
    expect(d.code).not.toContain("from machine import");
    expect(d.target).toMatch(/system level/i);
  });

  it("throws for unsupported boards instead of approximating", () => {
    expect(() =>
      generateAssemblyScript(baseInput({ boardId: "rc:comp:beaglebone-black", parts: [{ instanceId: "mcu-1", componentId: "rc:comp:beaglebone-black" }], assembly: buildStudioAssembly({ placements: [{ instanceId: "mcu-1", componentId: "rc:comp:beaglebone-black" }], catalog }) }), catalog),
    ).toThrow(RoboticsError);
  });

  it("throws for a missing board", () => {
    expect(() =>
      generateAssemblyScript(baseInput({ boardId: "rc:comp:nope" }), catalog),
    ).toThrow(RoboticsError);
  });

  it("warns and emits an honest draft when no template matched the intent", () => {
    const d = generateAssemblyScript(baseInput({ compiled: null, intentText: "fly to the moon" }), catalog);
    expect(d.assumptions.some((a) => /no workflow template matched/i.test(a))).toBe(true);
    // the code still renders with the raw intent logged
    expect(d.code).toContain("fly to the moon");
  });

  it("warns when motors lack a driver on the sheet", () => {
    const parts = [
      { instanceId: "mcu-1", componentId: "rc:comp:esp32-wroom-32" },
      { instanceId: "motor-1", componentId: "rc:comp:nema17-42bygh" },
      { instanceId: "bat-1", componentId: "rc:comp:lipo-3s-5200" },
    ];
    const d = generateAssemblyScript(baseInput({ parts, assembly: buildStudioAssembly({ placements: parts, catalog }) }), catalog);
    expect(d.warnings.some((w) => /motor driver/i.test(w))).toBe(true);
  });

  it("warns when a rejected intent is used (safety gate)", () => {
    const d = generateAssemblyScript(baseInput({ compiled: { approved: false, templateId: "", steps: [], assumptions: [] } }), catalog);
    expect(d.warnings.some((w) => /safety gate rejected/i.test(w))).toBe(true);
  });

  it("rejects when no board is placed", () => {
    expect(() =>
      generateAssemblyScript(baseInput({ parts: [{ instanceId: "m-1", componentId: "rc:comp:nema17-42bygh" }], assembly: buildStudioAssembly({ placements: [{ instanceId: "m-1", componentId: "rc:comp:nema17-42bygh" }], catalog }) }), catalog),
    ).toThrow(/no board placed/i);
  });
});

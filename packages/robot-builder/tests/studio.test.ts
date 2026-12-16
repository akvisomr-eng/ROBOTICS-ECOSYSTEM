import { describe, it, expect } from "vitest";
import {
  buildStudioAssembly,
  validateAssembly,
  studioSlotForCategory,
  generateBom,
  bomToCsv,
} from "@robotics/robot-builder";
import { buildSeedCatalog } from "@robotics/parts-catalog";

const catalog = buildSeedCatalog();

describe("studio slots", () => {
  it("maps catalog categories to roles", () => {
    expect(studioSlotForCategory("dev_boards")).toBe("board");
    expect(studioSlotForCategory("compute")).toBe("board");
    expect(studioSlotForCategory("motor_controllers")).toBe("driver");
    expect(studioSlotForCategory("motors")).toBe("motor");
    expect(studioSlotForCategory("actuators")).toBe("motor");
    expect(studioSlotForCategory("rangefinders")).toBe("sensor");
    expect(studioSlotForCategory("inertial_sensors")).toBe("sensor");
    expect(studioSlotForCategory("power_systems")).toBe("power");
    expect(studioSlotForCategory("mobility")).toBe("mobility");
    expect(studioSlotForCategory("mechanical_frames")).toBe("chassis");
    expect(studioSlotForCategory("fasteners")).toBe("other");
  });
});

describe("buildStudioAssembly", () => {
  const placements = [
    { instanceId: "mcu-1", componentId: "rc:comp:esp32-wroom-32" },
    { instanceId: "drv-1", componentId: "rc:comp:tb6612fng-driver" },
    { instanceId: "bat-1", componentId: "rc:comp:lipo-3s-5200" },
    { instanceId: "motor-1", componentId: "rc:comp:nema17-42bygh" },
    { instanceId: "motor-2", componentId: "rc:comp:nema17-42bygh" },
    { instanceId: "imu-1", componentId: "rc:comp:mpu6050-imu" },
  ];

  it("builds a valid assembly (components, joints, nets)", () => {
    const assembly = buildStudioAssembly({ placements, catalog });
    expect(assembly.components.length).toBe(6);
    const instanceIds = new Set(assembly.components.map((c) => c.instanceId));
    expect(instanceIds.has("mcu-1")).toBe(true);
    expect(instanceIds.has("motor-2")).toBe(true);

    // every non-board component is joint-attached to the board
    const board = "mcu-1";
    for (const pc of assembly.components) {
      if (pc.instanceId === board) continue;
      const j = assembly.joints.find((j) => j.childInstanceId === pc.instanceId);
      expect(j, `joint for ${pc.instanceId}`).toBeDefined();
      expect(j!.parentInstanceId).toBe(board);
    }

    // POWER net: board + power + driver
    const power = assembly.nets.find((n) => n.id === "net-power");
    expect(power).toBeDefined();
    expect(power!.memberInstanceIds).toEqual(expect.arrayContaining(["mcu-1", "bat-1", "drv-1"]));
    expect(power!.nominalVoltageV).toBeCloseTo(12.6, 1);

    // I2C bus net: board + sensors
    const bus = assembly.nets.find((n) => n.id === "net-bus");
    expect(bus).toBeDefined();
    expect(bus!.memberInstanceIds).toEqual(expect.arrayContaining(["mcu-1", "imu-1"]));
    expect(bus!.nominalVoltageV).toBeNull();
  });

  it("passes validation with board + motors + battery + driver + sensor", () => {
    const assembly = buildStudioAssembly({ placements, catalog });
    const validation = validateAssembly(assembly, catalog);
    expect(validation.valid).toBe(true);
    const errors = validation.issues.filter((i) => i.severity === "error");
    expect(errors).toHaveLength(0);
  });

  it("generates a BOM that lists each placed part", () => {
    const assembly = buildStudioAssembly({ placements, catalog });
    const bom = generateBom(assembly, catalog);
    expect(bom.lines.length).toBe(5); // 5 distinct components
    const csv = bomToCsv(bom);
    expect(csv).toContain("rc:comp:esp32-wroom-32");
    expect(csv).toContain("rc:comp:nema17-42bygh");
  });

  it("handles 2+ boards by targeting the first board (honest)", () => {
    const twoBoards = [
      { instanceId: "mcu-1", componentId: "rc:comp:esp32-wroom-32" },
      { instanceId: "mcu-2", componentId: "rc:comp:raspberry-pi-pico-w" },
      { instanceId: "bat-1", componentId: "rc:comp:lipo-3s-5200" },
    ];
    const assembly = buildStudioAssembly({ placements: twoBoards, catalog });
    // joints attach to first board only
    for (const j of assembly.joints) {
      expect(j.parentInstanceId).toBe("mcu-1");
    }
  });

  it("is deterministic", () => {
    const a = buildStudioAssembly({ placements, catalog });
    const b = buildStudioAssembly({ placements, catalog });
    expect(a).toEqual(b);
  });
});

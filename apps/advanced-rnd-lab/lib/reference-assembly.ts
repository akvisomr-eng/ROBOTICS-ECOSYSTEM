import type { Assembly } from "@robotics/shared-types";

/**
 * Reference assembly used by the demo pages. In the full product this comes
 * from the Robot Builder studio; here it is a concrete, validatable model.
 */
export function referenceAssembly(): Assembly {
  return {
    id: "asm_demo_amr_base",
    name: "AMR Test Base (demo)",
    robotType: "wheeled_amr",
    revision: 3,
    components: [
      { instanceId: "mcu-1", componentId: "rc:comp:esp32-wroom-32", positionMm: { x: 0, y: 0, z: 12 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "sbc-1", componentId: "rc:comp:raspberry-pi-5", positionMm: { x: 0, y: -30, z: 18 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "drv-1", componentId: "rc:comp:tb6612fng-driver", positionMm: { x: 35, y: 0, z: 12 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "bat-1", componentId: "rc:comp:lipo-3s-5200", positionMm: { x: 0, y: 45, z: 8 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "motor-1", componentId: "rc:comp:nema17-42bygh", positionMm: { x: 70, y: 25, z: 15 }, rotationDeg: { roll: 0, pitch: 0, yaw: 90 } },
      { instanceId: "motor-2", componentId: "rc:comp:nema17-42bygh", positionMm: { x: 70, y: -25, z: 15 }, rotationDeg: { roll: 0, pitch: 0, yaw: 90 } },
      { instanceId: "tof-1", componentId: "rc:comp:vl53l0x-tof", positionMm: { x: 95, y: 0, z: 14 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "imu-1", componentId: "rc:comp:mpu6050-imu", positionMm: { x: 10, y: 0, z: 20 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
    ],
    joints: [
      { id: "j-chassis-mcu", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "sbc-1" },
      { id: "j-chassis-drv", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "drv-1" },
      { id: "j-chassis-bat", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "bat-1" },
      { id: "j-drv-m1", kind: "continuous", parentInstanceId: "drv-1", childInstanceId: "motor-1", axis: { x: 0, y: 0, z: 1 } },
      { id: "j-drv-m2", kind: "continuous", parentInstanceId: "drv-1", childInstanceId: "motor-2", axis: { x: 0, y: 0, z: 1 } },
      { id: "j-chassis-tof", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "tof-1" },
      { id: "j-chassis-imu", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "imu-1" },
    ],
    nets: [
      { id: "net-power", name: "POWER_11V1", memberInstanceIds: ["bat-1", "drv-1", "sbc-1"], nominalVoltageV: 11.1 },
      { id: "net-i2c", name: "I2C_BUS", memberInstanceIds: ["mcu-1", "tof-1", "imu-1"], nominalVoltageV: 3.3 },
      { id: "net-pwm", name: "PWM_MOTORS", memberInstanceIds: ["mcu-1", "drv-1"], nominalVoltageV: 3.3 },
    ],
  };
}

/** Build workflow derived deterministically from the assembly. */
export interface WorkflowStage {
  title: string;
  detail: string;
  ids: string[]; // step ids/nets
  note?: string;
}

export function referenceWorkflow(): WorkflowStage[] {
  return [
    {
      title: "Stage 1 — MCU + SBC",
      detail: "Mount the ESP32 and the SBC against the chassis.",
      ids: ["mcu-1", "sbc-1", "j-chassis-mcu"],
    },
    {
      title: "Stage 2 — Power",
      detail: "Land the 3S LiPo on the chassis, wire POWER_11V1 to driver + SBC.",
      ids: ["bat-1", "net-power", "j-chassis-bat"],
    },
    {
      title: "Stage 3 — Motors",
      detail: "Mount NEMA 17s on the driver, run the continuous joints.",
      ids: ["motor-1", "motor-2", "drv-1", "j-drv-m1", "j-drv-m2"],
    },
    {
      title: "Stage 4 — Sensors",
      detail: "Mount the ToF range sensor and IMU on the chassis.",
      ids: ["tof-1", "imu-1", "j-chassis-tof", "j-chassis-imu"],
    },
    {
      title: "Stage 5 — Comms bring-up",
      detail: "Verify I2C bus and PWM nets, confirm 11.1 V power, validate BOM.",
      ids: ["net-i2c", "net-pwm"],
    },
  ];
}

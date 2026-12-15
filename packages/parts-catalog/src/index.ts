/**
 * parts-catalog — in-memory component catalog with provenance tracking.
 *
 * Seed data uses only widely published, well-known figures. Every attribute
 * block carries a provenance status; estimated/unknown values are never
 * presented as verified.
 */

import type { Component, ComponentRevision, PartCategory, ProvenanceStatus } from "@robotics/shared-types";
import { RoboticsError } from "@robotics/robotics-core";

const initialRev: ComponentRevision = {
  revision: "1.0",
  changedAt: "2026-12-15T00:00:00.000Z",
  note: "initial seed",
};

const expandRev: ComponentRevision = {
  revision: "1.1",
  changedAt: "2026-12-15T00:00:00.000Z",
  note: "seed expansion — curated from widely published figures",
};

const E = "community_contributed" as const;
const M = "manufacturer_supplied" as const;
const D = "distributor_supplied" as const;
const EST = "estimated" as const;
const UNK = "unknown" as const;

export interface CatalogQuery {
  text?: string;
  category?: PartCategory;
  manufacturer?: string;
  provenance?: ProvenanceStatus;
}

export class PartsCatalog {
  private readonly byId = new Map<string, Component>();

  register(component: Component): void {
    if (this.byId.has(component.id)) {
      throw new RoboticsError(
        "DUPLICATE_COMPONENT",
        `component ${component.id} already registered`,
      );
    }
    this.validate(component);
    this.byId.set(component.id, component);
  }

  get(id: string): Component | undefined {
    return this.byId.get(id);
  }

  require(id: string): Component {
    const c = this.byId.get(id);
    if (!c) throw new RoboticsError("COMPONENT_NOT_FOUND", `no component ${id}`);
    return c;
  }

  search(query: CatalogQuery = {}): Component[] {
    const text = query.text?.trim().toLowerCase();
    return [...this.byId.values()].filter((c) => {
      if (query.category && c.metadata.category !== query.category) return false;
      if (query.manufacturer && c.metadata.manufacturer.toLowerCase() !== query.manufacturer.toLowerCase())
        return false;
      if (query.provenance && c.provenance.electrical !== query.provenance && c.provenance.mechanical !== query.provenance)
        return false;
      if (text) {
        const hay = `${c.name} ${c.metadata.manufacturer} ${c.metadata.manufacturerPartNumber} ${c.metadata.subcategory ?? ""}`.toLowerCase();
        if (!hay.includes(text)) return false;
      }
      return true;
    });
  }

  size(): number {
    return this.byId.size;
  }

  private validate(c: Component): void {
    if (!c.id || !c.name) throw new RoboticsError("INVALID_COMPONENT", "id and name required");
    if (!c.metadata.manufacturer || !c.metadata.manufacturerPartNumber) {
      throw new RoboticsError(
        "INVALID_COMPONENT",
        `${c.id}: manufacturer and part number required`,
      );
    }
    if (c.electrical?.voltageMin !== undefined && c.electrical?.voltageMax !== undefined) {
      if (c.electrical.voltageMin > c.electrical.voltageMax) {
        throw new RoboticsError(
          "INVALID_COMPONENT",
          `${c.id}: voltageMin > voltageMax`,
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------


export const SEED_COMPONENTS: Component[] = [
  // -------------------------------------------------------------------------
  // Original seed (unchanged)
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:esp32-wroom-32",
    name: "ESP32-WROOM-32 Module",
    metadata: {
      manufacturer: "Espressif Systems",
      manufacturerPartNumber: "ESP32-WROOM-32E",
      category: "dev_boards",
      subcategory: "WiFi/BT SoC module",
      datasheetUrl: "https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32e_esp32-wroom-32ue_datasheet_en.pdf",
      lifecycleStatus: "active",
      license: "See Espressif terms",
    },
    electrical: {
      voltageMin: 3.0,
      voltageMax: 3.6,
      currentMaxContinuous: 0.5,
      logicLevels: [3.3],
      supportedProtocols: ["wifi", "bluetooth", "uart", "i2c", "spi"],
    },
    mechanical: {
      massKg: 0.009,
      dimensionsMm: { length: 18, width: 25.5, height: 3.1 },
    },
    operatingConditions: { temperatureMinC: -40, temperatureMaxC: 85 },
    provenance: {
      electrical: M,
      mechanical: M,
      availability: D,
    },
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:nema17-42bygh",
    name: "NEMA 17 Bipolar Stepper (42BYGH family)",
    metadata: {
      manufacturer: "Various (42BYGH standard frame)",
      manufacturerPartNumber: "42BYGH47",
      category: "motors",
      subcategory: "stepper",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 12,
      voltageMax: 24,
      currentMaxContinuous: 1.5,
      supportedProtocols: ["step_dir"],
    },
    mechanical: {
      torqueRated: 0.45,
      torqueMax: 0.55,
      rpmMax: 1500,
      massKg: 0.35,
      dimensionsMm: { length: 42, width: 42, height: 48 },
      shaftDiameterMm: 5,
    },
    provenance: {
      electrical: E,
      mechanical: EST,
      availability: UNK,
    },
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:mg996r-servo",
    name: "MG996R Metal-Gear Servo",
    metadata: {
      manufacturer: "TowerPro (and clones)",
      manufacturerPartNumber: "MG996R",
      category: "actuators",
      subcategory: "hobby servo",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.8,
      voltageMax: 7.2,
      currentMaxPeak: 2.5,
      supportedProtocols: ["pwm_servo"],
    },
    mechanical: {
      torqueRated: 1.1,
      torqueMax: 1.3,
      rpmMax: 130,
      massKg: 0.055,
      dimensionsMm: { length: 40.7, width: 19.7, height: 42.9 },
      shaftDiameterMm: 6,
    },
    provenance: {
      electrical: E,
      mechanical: E,
      availability: D,
    },
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:tb6600-driver",
    name: "TB6600 Stepper Driver",
    metadata: {
      manufacturer: "Toshiba (module vendors)",
      manufacturerPartNumber: "TB6600",
      category: "motor_controllers",
      subcategory: "stepper driver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 9,
      voltageMax: 42,
      currentMaxContinuous: 3.0,
      currentMaxPeak: 4.0,
      supportedProtocols: ["step_dir"],
    },
    mechanical: {
      massKg: 0.12,
      dimensionsMm: { length: 96, width: 70, height: 40 },
    },
    provenance: {
      electrical: E,
      mechanical: E,
      availability: D,
    },
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:608zz-bearing",
    name: "608ZZ Deep Groove Ball Bearing",
    metadata: {
      manufacturer: "SKF / generic",
      manufacturerPartNumber: "608ZZ",
      category: "transmission",
      subcategory: "ball bearing",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.012,
      dimensionsMm: { length: 8, width: 22, height: 7 },
      shaftDiameterMm: 8,
    },
    provenance: {
      electrical: UNK,
      mechanical: M,
      availability: D,
    },
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:lipo-3s-5200",
    name: "LiPo 3S 5200 mAh Battery Pack",
    metadata: {
      manufacturer: "Generic (Turnigy-class)",
      manufacturerPartNumber: "3S-5200",
      category: "power_systems",
      subcategory: "battery pack",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 9.0,
      voltageMax: 12.6,
      currentMaxContinuous: 10,
      powerMax: 120,
    },
    mechanical: {
      massKg: 0.42,
      dimensionsMm: { length: 145, width: 44, height: 25 },
    },
    provenance: {
      electrical: EST,
      mechanical: E,
      availability: D,
    },
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:vl53l0x-tof",
    name: "VL53L0X Time-of-Flight Rangefinder",
    metadata: {
      manufacturer: "STMicroelectronics",
      manufacturerPartNumber: "VL53L0X",
      category: "rangefinders",
      subcategory: "ToF laser",
      datasheetUrl: "https://www.st.com/resource/en/datasheet/vl53l0x.pdf",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 2.6,
      voltageMax: 5.5,
      logicLevels: [1.8, 3.3],
      supportedProtocols: ["i2c"],
      currentMaxContinuous: 0.02,
    },
    mechanical: {
      massKg: 0.004,
      dimensionsMm: { length: 10.2, width: 15.2, height: 1.9 },
    },
    provenance: {
      electrical: M,
      mechanical: M,
      availability: D,
    },
    verifiedSources: ["https://www.st.com/resource/en/datasheet/vl53l0x.pdf"],
    lastVerifiedAt: "2026-12-15T00:00:00.000Z",
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:mpu6050-imu",
    name: "MPU-6050 6-axis IMU",
    metadata: {
      manufacturer: "InvenSense / TDK",
      manufacturerPartNumber: "MPU-6050",
      category: "inertial_sensors",
      subcategory: "IMU",
      lifecycleStatus: "not_recommended_for_new_designs",
    },
    electrical: {
      voltageMin: 2.375,
      voltageMax: 3.46,
      logicLevels: [3.3],
      supportedProtocols: ["i2c"],
      currentMaxContinuous: 0.0039,
    },
    mechanical: {
      massKg: 0.003,
      dimensionsMm: { length: 4, width: 4, height: 0.9 },
    },
    provenance: {
      electrical: M,
      mechanical: M,
      availability: D,
    },
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:tb6612fng-driver",
    name: "TB6612FNG Dual H-Bridge Motor Driver",
    metadata: {
      manufacturer: "Toshiba",
      manufacturerPartNumber: "TB6612FNG",
      category: "motor_controllers",
      subcategory: "DC motor driver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.5,
      voltageMax: 13.5,
      currentMaxContinuous: 1.2,
      currentMaxPeak: 3.2,
      logicLevels: [3.3, 5],
      supportedProtocols: ["pwm"],
    },
    mechanical: {
      massKg: 0.01,
      dimensionsMm: { length: 20, width: 16, height: 1.5 },
    },
    provenance: {
      electrical: M,
      mechanical: E,
      availability: D,
    },
    revisionHistory: [initialRev],
  },
  {
    id: "rc:comp:raspberry-pi-5",
    name: "Raspberry Pi 5 Model B (8 GB)",
    metadata: {
      manufacturer: "Raspberry Pi Ltd",
      manufacturerPartNumber: "RPI5-8GB",
      category: "compute",
      subcategory: "single board computer",
      datasheetUrl: "https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-datasheet.pdf",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 5.0,
      voltageMax: 5.5,
      currentMaxContinuous: 5.0,
      powerMax: 25,
      logicLevels: [3.3],
      supportedProtocols: ["usb", "ethernet", "uart", "i2c", "spi", "pcie"],
    },
    mechanical: {
      massKg: 0.05,
      dimensionsMm: { length: 85, width: 56, height: 17 },
    },
    provenance: {
      electrical: M,
      mechanical: M,
      availability: D,
    },
    revisionHistory: [initialRev],
  },

  // -------------------------------------------------------------------------
  // dev_boards
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:arduino-uno-r3",
    name: "Arduino Uno R3 (ATmega328P)",
    metadata: {
      manufacturer: "Arduino",
      manufacturerPartNumber: "A000066",
      category: "dev_boards",
      subcategory: "8-bit dev board",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 7,
      voltageMax: 12,
      currentMaxContinuous: 0.5,
      logicLevels: [5],
      supportedProtocols: ["uart", "spi", "i2c", "usb"],
    },
    mechanical: {
      massKg: 0.025,
      dimensionsMm: { length: 68.6, width: 53.4, height: 15 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:arduino-nano",
    name: "Arduino Nano (ATmega328P)",
    metadata: {
      manufacturer: "Arduino",
      manufacturerPartNumber: "A000005",
      category: "dev_boards",
      subcategory: "8-bit dev board",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 7,
      voltageMax: 12,
      currentMaxContinuous: 0.5,
      logicLevels: [5],
      supportedProtocols: ["uart", "spi", "i2c", "usb"],
    },
    mechanical: {
      massKg: 0.007,
      dimensionsMm: { length: 45, width: 18, height: 8 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:arduino-mega-2560",
    name: "Arduino Mega 2560 R3",
    metadata: {
      manufacturer: "Arduino",
      manufacturerPartNumber: "A000067",
      category: "dev_boards",
      subcategory: "8-bit dev board",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 7,
      voltageMax: 12,
      currentMaxContinuous: 0.5,
      logicLevels: [5],
      supportedProtocols: ["uart", "spi", "i2c", "usb"],
    },
    mechanical: {
      massKg: 0.037,
      dimensionsMm: { length: 101.6, width: 53.4, height: 15 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:stm32f103-blue-pill",
    name: "STM32F103C8T6 Development Board (\"Blue Pill\")",
    metadata: {
      manufacturer: "STMicroelectronics (and clones)",
      manufacturerPartNumber: "STM32F103C8T6",
      category: "dev_boards",
      subcategory: "ARM Cortex-M3 dev board",
      lifecycleStatus: "active",
    },
    electrical: {
      logicLevels: [3.3],
      supportedProtocols: ["uart", "spi", "i2c", "usb"],
    },
    mechanical: {
      massKg: 0.02,
      dimensionsMm: { length: 53, width: 22.8, height: 12 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:raspberry-pi-pico-w",
    name: "Raspberry Pi Pico W",
    metadata: {
      manufacturer: "Raspberry Pi Ltd",
      manufacturerPartNumber: "SC0918",
      category: "dev_boards",
      subcategory: "RP2040 microcontroller board",
      datasheetUrl: "https://datasheets.raspberrypi.com/picow/raspberry-pi-pico-w-datasheet.pdf",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 1.8,
      voltageMax: 5.5,
      currentMaxContinuous: 0.5,
      logicLevels: [3.3],
      supportedProtocols: ["usb", "uart", "spi", "i2c", "wifi"],
    },
    mechanical: {
      massKg: 0.003,
      dimensionsMm: { length: 51, width: 21, height: 4 },
    },
    provenance: { electrical: M, mechanical: M, availability: D },
    verifiedSources: ["https://datasheets.raspberrypi.com/picow/raspberry-pi-pico-w-datasheet.pdf"],
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:teensy-41",
    name: "Teensy 4.1",
    metadata: {
      manufacturer: "PJRC",
      manufacturerPartNumber: "TEENSY41",
      category: "dev_boards",
      subcategory: "ARM Cortex-M7 dev board",
      lifecycleStatus: "active",
    },
    electrical: {
      logicLevels: [3.3],
      supportedProtocols: ["usb", "uart", "spi", "i2c"],
    },
    mechanical: {
      dimensionsMm: { length: 61, width: 18, height: 4 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:nodemcu-esp8266",
    name: "NodeMCU Development Board (ESP8266 ESP-12E)",
    metadata: {
      manufacturer: "Espressif Systems (module vendors)",
      manufacturerPartNumber: "ESP8266MOD",
      category: "dev_boards",
      subcategory: "WiFi SoC dev board",
      lifecycleStatus: "active",
    },
    electrical: {
      logicLevels: [3.3],
      supportedProtocols: ["wifi", "uart", "i2c", "spi"],
    },
    mechanical: {
      massKg: 0.01,
      dimensionsMm: { length: 49, width: 25.6, height: 12 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:esp32-s3-devkitc-1",
    name: "ESP32-S3-DevKitC-1",
    metadata: {
      manufacturer: "Espressif Systems",
      manufacturerPartNumber: "ESP32-S3-DevKitC-1",
      category: "dev_boards",
      subcategory: "WiFi/BT SoC dev board",
      lifecycleStatus: "active",
    },
    electrical: {
      logicLevels: [3.3],
      supportedProtocols: ["wifi", "bluetooth", "uart", "i2c", "spi", "usb"],
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:feather-nrf52840",
    name: "Feather nRF52840 Express",
    metadata: {
      manufacturer: "Adafruit Industries",
      manufacturerPartNumber: "4062",
      category: "dev_boards",
      subcategory: "BLE dev board",
      lifecycleStatus: "active",
    },
    electrical: {
      logicLevels: [3.3],
      supportedProtocols: ["bluetooth", "uart", "spi", "i2c", "usb"],
    },
    mechanical: {
      dimensionsMm: { length: 50.8, width: 22.8, height: 8 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:beaglebone-black",
    name: "BeagleBone Black",
    metadata: {
      manufacturer: "BeagleBoard.org",
      manufacturerPartNumber: "BBB",
      category: "dev_boards",
      subcategory: "ARM Cortex-A8 SBC",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.75,
      voltageMax: 5.25,
      currentMaxContinuous: 0.5,
      logicLevels: [3.3],
      supportedProtocols: ["usb", "ethernet", "uart", "spi", "i2c"],
    },
    mechanical: {
      massKg: 0.04,
      dimensionsMm: { length: 86.4, width: 53.4, height: 15 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // compute
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:raspberry-pi-zero-2-w",
    name: "Raspberry Pi Zero 2 W",
    metadata: {
      manufacturer: "Raspberry Pi Ltd",
      manufacturerPartNumber: "SC0510",
      category: "compute",
      subcategory: "single board computer",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.75,
      voltageMax: 5.25,
      logicLevels: [3.3],
      supportedProtocols: ["usb", "wifi", "bluetooth"],
    },
    mechanical: {
      massKg: 0.012,
      dimensionsMm: { length: 65, width: 30, height: 5 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:jetson-nano-devkit",
    name: "Jetson Nano Developer Kit (4 GB)",
    metadata: {
      manufacturer: "NVIDIA",
      manufacturerPartNumber: "JETSON-NANO-DEV-KIT",
      category: "compute",
      subcategory: "AI dev kit",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.75,
      voltageMax: 5.25,
      logicLevels: [3.3],
      supportedProtocols: ["usb", "ethernet", "uart", "spi", "i2c"],
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // motor_controllers
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:l298n-driver",
    name: "L298N Dual H-Bridge Module",
    metadata: {
      manufacturer: "STMicroelectronics (module vendors)",
      manufacturerPartNumber: "L298N",
      category: "motor_controllers",
      subcategory: "DC motor driver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 5,
      voltageMax: 35,
      currentMaxContinuous: 2.0,
      currentMaxPeak: 4.0,
      logicLevels: [3.3, 5],
      supportedProtocols: ["pwm"],
    },
    mechanical: {
      massKg: 0.025,
      dimensionsMm: { length: 43, width: 43, height: 25 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:drv8833-driver",
    name: "DRV8833 Dual H-Bridge Motor Driver",
    metadata: {
      manufacturer: "Texas Instruments",
      manufacturerPartNumber: "DRV8833",
      category: "motor_controllers",
      subcategory: "DC motor driver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 2.7,
      voltageMax: 10.8,
      currentMaxContinuous: 1.0,
      currentMaxPeak: 2.0,
      logicLevels: [3.3],
      supportedProtocols: ["pwm"],
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:drv8871-driver",
    name: "DRV8871 Single H-Bridge Motor Driver",
    metadata: {
      manufacturer: "Texas Instruments",
      manufacturerPartNumber: "DRV8871",
      category: "motor_controllers",
      subcategory: "DC motor driver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 6.5,
      voltageMax: 45,
      currentMaxContinuous: 2.0,
      currentMaxPeak: 3.6,
      logicLevels: [3.3, 5],
      supportedProtocols: ["pwm"],
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:a4988-driver",
    name: "A4988 Stepper Driver Carrier",
    metadata: {
      manufacturer: "Allegro Microsystems (carriers)",
      manufacturerPartNumber: "A4988",
      category: "motor_controllers",
      subcategory: "stepper driver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 8,
      voltageMax: 35,
      currentMaxContinuous: 1.0,
      currentMaxPeak: 2.0,
      logicLevels: [3.3, 5],
      supportedProtocols: ["step_dir"],
    },
    mechanical: {
      massKg: 0.005,
      dimensionsMm: { length: 20, width: 16, height: 4 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:tmc2209-driver",
    name: "TMC2209 SilentStepStick Stepper Driver",
    metadata: {
      manufacturer: "TRINAMIC Motion Control",
      manufacturerPartNumber: "TMC2209",
      category: "motor_controllers",
      subcategory: "stepper driver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.75,
      voltageMax: 29,
      currentMaxContinuous: 1.0,
      currentMaxPeak: 2.0,
      logicLevels: [3.3, 5],
      supportedProtocols: ["step_dir", "uart"],
    },
    mechanical: {
      massKg: 0.006,
      dimensionsMm: { length: 20, width: 16, height: 4 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:uln2003-driver",
    name: "ULN2003 Darlington Driver Board",
    metadata: {
      manufacturer: "Texas Instruments (boards)",
      manufacturerPartNumber: "ULN2003",
      category: "motor_controllers",
      subcategory: "darlington array",
      lifecycleStatus: "active",
    },
    electrical: {
      currentMaxContinuous: 0.5,
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:esc-30a",
    name: "30 A Brushless ESC (BLHeli_S class)",
    metadata: {
      manufacturer: "Various (hobby vendors)",
      manufacturerPartNumber: "ESC-30A-BLHELIS",
      category: "motor_controllers",
      subcategory: "BLDC ESC",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 6,
      voltageMax: 16.8,
      currentMaxContinuous: 30,
      supportedProtocols: ["pwm"],
    },
    provenance: { electrical: EST, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // actuators
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:sg90-servo",
    name: "SG90 Micro Servo",
    metadata: {
      manufacturer: "TowerPro (and clones)",
      manufacturerPartNumber: "SG90",
      category: "actuators",
      subcategory: "hobby servo",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.8,
      voltageMax: 6.0,
      currentMaxPeak: 0.75,
      supportedProtocols: ["pwm_servo"],
    },
    mechanical: {
      torqueRated: 0.17,
      torqueMax: 0.2,
      rpmMax: 100,
      massKg: 0.009,
      dimensionsMm: { length: 22.8, width: 12.2, height: 22.5 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:mg90s-servo",
    name: "MG90S Micro Servo (metal gear)",
    metadata: {
      manufacturer: "TowerPro (and clones)",
      manufacturerPartNumber: "MG90S",
      category: "actuators",
      subcategory: "hobby servo",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.8,
      voltageMax: 6.0,
      currentMaxPeak: 1.0,
      supportedProtocols: ["pwm_servo"],
    },
    mechanical: {
      torqueRated: 0.2,
      torqueMax: 0.25,
      rpmMax: 100,
      massKg: 0.013,
      dimensionsMm: { length: 22.5, width: 12.2, height: 22.5 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // motors
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:nema23-stepper",
    name: "NEMA 23 Stepper Motor (23HS family)",
    metadata: {
      manufacturer: "Various (23HS standard frame)",
      manufacturerPartNumber: "23HS22",
      category: "motors",
      subcategory: "stepper",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 12,
      voltageMax: 24,
      currentMaxContinuous: 2.2,
      supportedProtocols: ["step_dir"],
    },
    mechanical: {
      torqueMax: 0.85,
      massKg: 0.7,
      dimensionsMm: { length: 57, width: 57, height: 56 },
      shaftDiameterMm: 6.35,
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:28byj-48",
    name: "28BYJ-48 Unipolar Stepper Motor",
    metadata: {
      manufacturer: "Various (StepperOnline-class)",
      manufacturerPartNumber: "28BYJ-48",
      category: "motors",
      subcategory: "stepper",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 5,
      voltageMax: 5,
      currentMaxContinuous: 0.2,
      supportedProtocols: ["step_dir"],
    },
    mechanical: {
      torqueRated: 0.03,
      rpmMax: 15,
      massKg: 0.03,
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:rs-550-motor",
    name: "RS-550 DC Motor (12 V)",
    metadata: {
      manufacturer: "Mabuchi Motor (and clones)",
      manufacturerPartNumber: "RS-550",
      category: "motors",
      subcategory: "DC motor",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 6,
      voltageMax: 18,
      currentMaxContinuous: 1.5,
    },
    mechanical: {
      rpmMax: 16000,
      massKg: 0.16,
    },
    provenance: { electrical: EST, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:n20-gear-motor",
    name: "N20 Gear Motor (12 V, 100 RPM)",
    metadata: {
      manufacturer: "Various (N20 standard frame)",
      manufacturerPartNumber: "N20-12V-100RPM",
      category: "motors",
      subcategory: "gear motor",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 12,
      voltageMax: 12,
      currentMaxContinuous: 0.6,
    },
    mechanical: {
      rpmRated: 100,
      torqueRated: 0.05,
      massKg: 0.035,
      dimensionsMm: { length: 26, width: 12, height: 10 },
    },
    provenance: { electrical: EST, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:jgb37-520-motor",
    name: "JGB37-520 Gear Motor (12 V, 100 RPM)",
    metadata: {
      manufacturer: "Various (JGB37 standard frame)",
      manufacturerPartNumber: "JGB37-520",
      category: "motors",
      subcategory: "gear motor",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 6,
      voltageMax: 12,
      currentMaxContinuous: 1.5,
    },
    mechanical: {
      rpmRated: 100,
      torqueRated: 0.4,
      massKg: 0.25,
      dimensionsMm: { length: 70, width: 37, height: 25 },
    },
    provenance: { electrical: EST, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // mobility
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:wheel-65",
    name: "65 mm Rubber Drive Wheel (D-shaft)",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "WHL-65-DS",
      category: "mobility",
      subcategory: "wheel",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.06,
      dimensionsMm: { length: 65, width: 65, height: 30 },
      shaftDiameterMm: 6,
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:omni-wheel-3in",
    name: "3\" Omni Wheel (8 rollers)",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "OMNI-3-8R",
      category: "mobility",
      subcategory: "omni wheel",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.08,
      dimensionsMm: { length: 76, width: 76, height: 30 },
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:mecanum-wheel-3in",
    name: "3\" Mecanum Wheel",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "MEC-3",
      category: "mobility",
      subcategory: "mecanum wheel",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.12,
      dimensionsMm: { length: 76, width: 76, height: 34 },
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:hoverboard-hub-motor",
    name: "Hoverboard Hub Motor (6.5\")",
    metadata: {
      manufacturer: "Various (hoverboard standard)",
      manufacturerPartNumber: "HB-MOTOR-65",
      category: "mobility",
      subcategory: "hub motor",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 36,
      voltageMax: 42,
      currentMaxContinuous: 5,
    },
    mechanical: {
      massKg: 2.5,
      dimensionsMm: { length: 165, width: 165, height: 60 },
    },
    provenance: { electrical: EST, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // power_systems
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:li-ion-18650",
    name: "18650 Li-ion Cell (3400 mAh class)",
    metadata: {
      manufacturer: "Panasonic/Sanyo-class (and clones)",
      manufacturerPartNumber: "NCR18650B",
      category: "power_systems",
      subcategory: "battery cell",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 2.5,
      voltageMax: 4.2,
      currentMaxContinuous: 1.5,
    },
    mechanical: {
      massKg: 0.047,
      dimensionsMm: { length: 65, width: 18, height: 18 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:lm2596-buck",
    name: "LM2596 Buck Converter Module",
    metadata: {
      manufacturer: "Texas Instruments (module vendors)",
      manufacturerPartNumber: "LM2596",
      category: "power_systems",
      subcategory: "DC-DC buck",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.5,
      voltageMax: 40,
      currentMaxContinuous: 2.0,
    },
    mechanical: {
      massKg: 0.02,
      dimensionsMm: { length: 43, width: 21, height: 14 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:ams1117-33",
    name: "AMS1117-3.3 Low-Dropout Regulator",
    metadata: {
      manufacturer: "Advanced Monolithic Systems (clones)",
      manufacturerPartNumber: "AMS1117-3.3",
      category: "power_systems",
      subcategory: "LDO",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.5,
      voltageMax: 12,
      currentMaxContinuous: 1.0,
    },
    mechanical: {
      massKg: 0.0002,
      dimensionsMm: { length: 6.5, width: 3.5, height: 1.8 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:xl4015-buck",
    name: "XL4015 5 A Buck Converter Module",
    metadata: {
      manufacturer: "Xlsemi (module vendors)",
      manufacturerPartNumber: "XL4015",
      category: "power_systems",
      subcategory: "DC-DC buck",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 8,
      voltageMax: 36,
      currentMaxContinuous: 3.0,
    },
    mechanical: {
      massKg: 0.03,
      dimensionsMm: { length: 43, width: 21, height: 14 },
    },
    provenance: { electrical: EST, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:mt3608-boost",
    name: "MT3608 Boost Converter Module",
    metadata: {
      manufacturer: "Microne (and clones)",
      manufacturerPartNumber: "MT3608",
      category: "power_systems",
      subcategory: "DC-DC boost",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 2,
      voltageMax: 24,
      currentMaxContinuous: 1.0,
    },
    mechanical: {
      massKg: 0.008,
      dimensionsMm: { length: 34, width: 17, height: 7 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // pcb_interconnect
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:jst-ph-2pin",
    name: "JST-PH 2.0 mm 2-Pin Connector Set",
    metadata: {
      manufacturer: "JST (and clones)",
      manufacturerPartNumber: "PH-2-KIT",
      category: "pcb_interconnect",
      subcategory: "wire-to-board connector",
      lifecycleStatus: "active",
    },
    electrical: {
      currentMaxContinuous: 2.0,
    },
    mechanical: {
      massKg: 0.002,
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:xt60-connector",
    name: "XT60 Connector Pair (male + female)",
    metadata: {
      manufacturer: "Amass (and clones)",
      manufacturerPartNumber: "XT60",
      category: "pcb_interconnect",
      subcategory: "power connector",
      lifecycleStatus: "active",
    },
    electrical: {
      currentMaxContinuous: 30,
    },
    mechanical: {
      massKg: 0.015,
    },
    provenance: { electrical: EST, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:dupont-jumper-set",
    name: "Jumper Wire Set (40×100 mm, M-M/M-F/F-F)",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "DUPONT-40",
      category: "pcb_interconnect",
      subcategory: "prototyping wire",
      lifecycleStatus: "active",
    },
    electrical: {
      currentMaxContinuous: 1.0,
    },
    mechanical: {
      massKg: 0.05,
    },
    provenance: { electrical: EST, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // transmission
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:gt2-belt-6mm",
    name: "GT2 Timing Belt (6 mm × 250 mm loop)",
    metadata: {
      manufacturer: "Various (GT2 standard)",
      manufacturerPartNumber: "GT2-6-250",
      category: "transmission",
      subcategory: "timing belt",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.01,
      dimensionsMm: { length: 250, width: 6, height: 2 },
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:gt2-pulley-20t",
    name: "GT2 Pulley 20 Tooth (5 mm bore)",
    metadata: {
      manufacturer: "Various (GT2 standard)",
      manufacturerPartNumber: "GT2-20-5",
      category: "transmission",
      subcategory: "pulley",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.01,
      dimensionsMm: { length: 12, width: 12, height: 7 },
      shaftDiameterMm: 5,
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:t8-lead-screw",
    name: "T8 Lead Screw (2 mm lead, 300 mm)",
    metadata: {
      manufacturer: "Various (T8 standard)",
      manufacturerPartNumber: "T8-2-300",
      category: "transmission",
      subcategory: "lead screw",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.08,
      dimensionsMm: { length: 300, width: 8, height: 8 },
      shaftDiameterMm: 8,
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:625zz-bearing",
    name: "625ZZ Deep Groove Ball Bearing",
    metadata: {
      manufacturer: "SKF / generic",
      manufacturerPartNumber: "625ZZ",
      category: "transmission",
      subcategory: "ball bearing",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.005,
      dimensionsMm: { length: 16, width: 16, height: 5 },
      shaftDiameterMm: 5,
    },
    provenance: { electrical: UNK, mechanical: M, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // mechanical_frames
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:extrusion-2020",
    name: "2020 Aluminum Extrusion (100 mm)",
    metadata: {
      manufacturer: "Various (misumi-class)",
      manufacturerPartNumber: "2020-100",
      category: "mechanical_frames",
      subcategory: "profile",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.045,
      dimensionsMm: { length: 100, width: 20, height: 20 },
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:chassis-2wd",
    name: "2WD Robot Chassis Kit (acrylic, with brackets)",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "CHS-2WD-A",
      category: "mechanical_frames",
      subcategory: "chassis",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.35,
      dimensionsMm: { length: 240, width: 140, height: 60 },
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // fasteners
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:m3-shcs-10",
    name: "M3×10 Socket Head Cap Screw (DIN 912, pack of 50)",
    metadata: {
      manufacturer: "Various (DIN 912 standard)",
      manufacturerPartNumber: "DIN912-M3x10-50",
      category: "fasteners",
      subcategory: "cap screw",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.04,
    },
    provenance: { electrical: UNK, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:heatset-insert-m3",
    name: "M3 Brass Heat-Set Insert (pack of 50)",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "HSI-M3-50",
      category: "fasteners",
      subcategory: "threaded insert",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.02,
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // inertial_sensors
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:mpu9250-imu",
    name: "MPU-9250 9-axis IMU",
    metadata: {
      manufacturer: "InvenSense / TDK",
      manufacturerPartNumber: "MPU-9250",
      category: "inertial_sensors",
      subcategory: "IMU",
      lifecycleStatus: "not_recommended_for_new_designs",
    },
    electrical: {
      logicLevels: [3.3],
      supportedProtocols: ["i2c", "spi"],
    },
    mechanical: {
      massKg: 0.001,
      dimensionsMm: { length: 3, width: 3, height: 1 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:bno055-imu",
    name: "BNO055 Absolute Orientation Sensor",
    metadata: {
      manufacturer: "Bosch Sensortec",
      manufacturerPartNumber: "BNO055",
      category: "inertial_sensors",
      subcategory: "9-axis absolute orientation IMU",
      lifecycleStatus: "unknown",
    },
    electrical: {
      voltageMin: 2.4,
      voltageMax: 3.6,
      logicLevels: [3.3],
      supportedProtocols: ["i2c", "uart"],
    },
    mechanical: {
      massKg: 0.001,
      dimensionsMm: { length: 3.8, width: 5.2, height: 1.1 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // position_sensors
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:as5600-encoder",
    name: "AS5600 Magnetic Position Sensor",
    metadata: {
      manufacturer: "AMS",
      manufacturerPartNumber: "AS5600",
      category: "position_sensors",
      subcategory: "magnetic encoder",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 3.3,
      voltageMax: 5.0,
      supportedProtocols: ["i2c", "pwm"],
    },
    mechanical: {
      massKg: 0.001,
      dimensionsMm: { length: 4, width: 4, height: 0.9 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:ky040-encoder",
    name: "KY-040 Rotary Encoder Module",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "KY-040",
      category: "position_sensors",
      subcategory: "rotary encoder",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 3.3,
      voltageMax: 5.0,
    },
    mechanical: {
      massKg: 0.008,
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // rangefinders
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:vl53l1x-tof",
    name: "VL53L1X Time-of-Flight Rangefinder",
    metadata: {
      manufacturer: "STMicroelectronics",
      manufacturerPartNumber: "VL53L1X",
      category: "rangefinders",
      subcategory: "ToF laser",
      datasheetUrl: "https://www.st.com/resource/en/datasheet/vl53l1x.pdf",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 2.6,
      voltageMax: 5.5,
      logicLevels: [1.8, 3.3],
      supportedProtocols: ["i2c"],
      currentMaxContinuous: 0.02,
    },
    mechanical: {
      massKg: 0.005,
      dimensionsMm: { length: 10.2, width: 15.2, height: 1.9 },
    },
    provenance: { electrical: M, mechanical: M, availability: D },
    verifiedSources: ["https://www.st.com/resource/en/datasheet/vl53l1x.pdf"],
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:hcsr04-ultrasonic",
    name: "HC-SR04 Ultrasonic Rangefinder",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "HC-SR04",
      category: "rangefinders",
      subcategory: "ultrasonic",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 5,
      voltageMax: 5,
    },
    mechanical: {
      massKg: 0.01,
      dimensionsMm: { length: 45, width: 20, height: 15 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:tfmini-plus",
    name: "TFmini Plus LiDAR Rangefinder",
    metadata: {
      manufacturer: "Benewake",
      manufacturerPartNumber: "TFmini-Plus",
      category: "rangefinders",
      subcategory: "single-point LiDAR",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.5,
      voltageMax: 5.5,
      supportedProtocols: ["uart"],
    },
    mechanical: {
      massKg: 0.05,
      dimensionsMm: { length: 42, width: 26, height: 15 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // force_environment_sensors
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:bmp280-sensor",
    name: "BMP280 Barometric Pressure Sensor",
    metadata: {
      manufacturer: "Bosch Sensortec",
      manufacturerPartNumber: "BMP280",
      category: "force_environment_sensors",
      subcategory: "pressure sensor",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 1.71,
      voltageMax: 3.6,
      logicLevels: [3.3],
      supportedProtocols: ["i2c", "spi"],
    },
    mechanical: {
      massKg: 0.001,
      dimensionsMm: { length: 2, width: 2.5, height: 0.9 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:bme280-sensor",
    name: "BME280 Pressure/Humidity/Temperature Sensor",
    metadata: {
      manufacturer: "Bosch Sensortec",
      manufacturerPartNumber: "BME280",
      category: "force_environment_sensors",
      subcategory: "environmental sensor",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 1.71,
      voltageMax: 3.6,
      logicLevels: [3.3],
      supportedProtocols: ["i2c", "spi"],
    },
    mechanical: {
      massKg: 0.001,
      dimensionsMm: { length: 2.5, width: 2.5, height: 0.93 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:dht22-sensor",
    name: "DHT22 / AM2302 Humidity & Temperature Sensor",
    metadata: {
      manufacturer: "Aosong Electronics (and clones)",
      manufacturerPartNumber: "AM2302",
      category: "force_environment_sensors",
      subcategory: "humidity/temperature",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 3.3,
      voltageMax: 6.0,
    },
    mechanical: {
      massKg: 0.004,
      dimensionsMm: { length: 14, width: 18, height: 5.5 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:ds18b20-sensor",
    name: "DS18B20 Waterproof Temperature Probe",
    metadata: {
      manufacturer: "Maxim Integrated / Analog Devices",
      manufacturerPartNumber: "DS18B20",
      category: "force_environment_sensors",
      subcategory: "temperature (1-Wire)",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 3.0,
      voltageMax: 5.5,
      supportedProtocols: ["onewire"],
    },
    mechanical: {
      massKg: 0.01,
      dimensionsMm: { length: 50, width: 6, height: 6 },
    },
    provenance: { electrical: M, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:bh1750-sensor",
    name: "BH1750FVI Ambient Light Sensor Module",
    metadata: {
      manufacturer: "ROHM Semiconductor (modules)",
      manufacturerPartNumber: "BH1750FVI",
      category: "force_environment_sensors",
      subcategory: "ambient light",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 2.4,
      voltageMax: 3.6,
      logicLevels: [3.3],
      supportedProtocols: ["i2c"],
    },
    mechanical: {
      massKg: 0.003,
      dimensionsMm: { length: 15, width: 11, height: 3 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:hcsr501-pir",
    name: "HC-SR501 PIR Motion Sensor Module",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "HC-SR501",
      category: "force_environment_sensors",
      subcategory: "PIR motion",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.5,
      voltageMax: 12,
    },
    mechanical: {
      massKg: 0.015,
      dimensionsMm: { length: 32, width: 24, height: 15 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:acs712-current",
    name: "ACS712 20 A Current Sensor Module",
    metadata: {
      manufacturer: "Allegro Microsystems (modules)",
      manufacturerPartNumber: "ACS712-20A",
      category: "force_environment_sensors",
      subcategory: "current sensor",
      lifecycleStatus: "unknown",
    },
    electrical: {
      voltageMin: 4.5,
      voltageMax: 5.5,
    },
    mechanical: {
      massKg: 0.01,
      dimensionsMm: { length: 31, width: 15, height: 5 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:ina219-monitor",
    name: "INA219 Current/Power Monitor Module",
    metadata: {
      manufacturer: "Texas Instruments",
      manufacturerPartNumber: "INA219",
      category: "force_environment_sensors",
      subcategory: "current/power monitor",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 3,
      voltageMax: 5.5,
      logicLevels: [3.3],
      supportedProtocols: ["i2c"],
    },
    mechanical: {
      massKg: 0.005,
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // cameras
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:ov2640-camera",
    name: "OV2640 2 MP Camera Module",
    metadata: {
      manufacturer: "OmniVision (modules)",
      manufacturerPartNumber: "OV2640",
      category: "cameras",
      subcategory: "image sensor module",
      lifecycleStatus: "active",
    },
    electrical: {
      logicLevels: [3.3],
      supportedProtocols: ["i2c"],
    },
    mechanical: {
      massKg: 0.004,
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:rpicam-module-3",
    name: "Raspberry Pi Camera Module 3",
    metadata: {
      manufacturer: "Raspberry Pi Ltd",
      manufacturerPartNumber: "RPI-CAM-M3",
      category: "cameras",
      subcategory: "CSI camera module",
      lifecycleStatus: "active",
    },
    electrical: {
      supportedProtocols: ["csi"],
    },
    mechanical: {
      massKg: 0.005,
      dimensionsMm: { length: 25, width: 24, height: 7 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:realsense-d435",
    name: "Intel RealSense Depth Camera D435",
    metadata: {
      manufacturer: "Intel",
      manufacturerPartNumber: "D435",
      category: "cameras",
      subcategory: "stereo depth camera",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.75,
      voltageMax: 5.25,
      supportedProtocols: ["usb"],
    },
    mechanical: {
      massKg: 0.072,
      dimensionsMm: { length: 90, width: 25, height: 25 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // communication
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:hc05-bluetooth",
    name: "HC-05 Bluetooth SPP Module",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "HC-05",
      category: "communication",
      subcategory: "Bluetooth serial",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 3.6,
      voltageMax: 6.0,
      logicLevels: [3.3],
      supportedProtocols: ["bluetooth", "uart"],
    },
    mechanical: {
      massKg: 0.005,
      dimensionsMm: { length: 27, width: 13, height: 2 },
    },
    provenance: { electrical: E, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:nrf24l01-radio",
    name: "nRF24L01+ 2.4 GHz Transceiver Module",
    metadata: {
      manufacturer: "Nordic Semiconductor (modules)",
      manufacturerPartNumber: "nRF24L01+",
      category: "communication",
      subcategory: "radio transceiver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 1.9,
      voltageMax: 3.6,
      logicLevels: [3.3],
      supportedProtocols: ["spi"],
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:mcp2515-can",
    name: "MCP2515 CAN Bus Module (TJA1050)",
    metadata: {
      manufacturer: "Microchip (modules)",
      manufacturerPartNumber: "MCP2515",
      category: "communication",
      subcategory: "CAN bus interface",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.5,
      voltageMax: 5.5,
      supportedProtocols: ["can", "spi"],
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:max485-rs485",
    name: "MAX485 RS-485 Transceiver Module",
    metadata: {
      manufacturer: "Analog Devices / Maxim (modules)",
      manufacturerPartNumber: "MAX485",
      category: "communication",
      subcategory: "RS-485 transceiver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.75,
      voltageMax: 5.25,
      supportedProtocols: ["uart", "rs485"],
    },
    mechanical: {
      massKg: 0.008,
      dimensionsMm: { length: 45, width: 14, height: 12 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:neo-6m-gps",
    name: "u-blox NEO-6M GPS Receiver Module",
    metadata: {
      manufacturer: "u-blox (modules)",
      manufacturerPartNumber: "NEO-6M",
      category: "communication",
      subcategory: "GNSS receiver",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 3.3,
      voltageMax: 5.0,
      supportedProtocols: ["uart"],
    },
    mechanical: {
      massKg: 0.015,
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:rfm95-lora",
    name: "RFM95W LoRa Transceiver Module (868/915 MHz)",
    metadata: {
      manufacturer: "HopeRF",
      manufacturerPartNumber: "RFM95W-868S2",
      category: "communication",
      subcategory: "LoRa radio",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 3.3,
      voltageMax: 3.6,
      logicLevels: [3.3],
      supportedProtocols: ["spi", "lora"],
    },
    mechanical: {
      massKg: 0.006,
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // passives_semiconductors
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:pc817-optocoupler",
    name: "PC817 Optocoupler",
    metadata: {
      manufacturer: "Sharp / ON Semiconductor (clones)",
      manufacturerPartNumber: "PC817",
      category: "passives_semiconductors",
      subcategory: "optocoupler",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMax: 80,
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:1n4007-diode",
    name: "1N4007 General-Purpose Rectifier Diode",
    metadata: {
      manufacturer: "ON Semiconductor (clones)",
      manufacturerPartNumber: "1N4007",
      category: "passives_semiconductors",
      subcategory: "rectifier diode",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMax: 1000,
      currentMaxContinuous: 1.0,
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:ws2812b-strip",
    name: "WS2812B Addressable LED Strip (60 px/m, 5 m)",
    metadata: {
      manufacturer: "WorldSemi",
      manufacturerPartNumber: "WS2812B-60-5M",
      category: "passives_semiconductors",
      subcategory: "addressable LED strip",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 4.5,
      voltageMax: 5.5,
      powerMax: 90,
      supportedProtocols: ["single_wire"],
    },
    mechanical: {
      massKg: 0.15,
      dimensionsMm: { length: 5000, width: 12, height: 3 },
    },
    provenance: { electrical: E, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:irf520-module",
    name: "IRF520 MOSFET Driver Module",
    metadata: {
      manufacturer: "Infineon (modules)",
      manufacturerPartNumber: "IRF520",
      category: "passives_semiconductors",
      subcategory: "N-MOSFET module",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 5,
      voltageMax: 24,
      currentMaxContinuous: 3.0,
      logicLevels: [3.3, 5],
      supportedProtocols: ["pwm"],
    },
    provenance: { electrical: EST, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // end_effectors
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:robotiq-2f85",
    name: "Robotiq 2F-85 Adaptive Gripper",
    metadata: {
      manufacturer: "Robotiq",
      manufacturerPartNumber: "2F-85",
      category: "end_effectors",
      subcategory: "adaptive 2-finger gripper",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.9,
    },
    provenance: { electrical: UNK, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // humanoid_components
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:dynamixel-xl430",
    name: "DYNAMIXEL XL430-W250 Smart Servo",
    metadata: {
      manufacturer: "ROBOTIS",
      manufacturerPartNumber: "XL430-W250",
      category: "humanoid_components",
      subcategory: "smart servo",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 9.6,
      voltageMax: 14.8,
      supportedProtocols: ["uart"],
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // quadruped_components
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:sts3215-servo",
    name: "STS3215 Serial Bus Servo (quadruped-class)",
    metadata: {
      manufacturer: "Feetech",
      manufacturerPartNumber: "STS3215",
      category: "quadruped_components",
      subcategory: "serial bus servo",
      lifecycleStatus: "active",
    },
    electrical: {
      supportedProtocols: ["uart"],
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // aerial_underwater
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:bldc-2212-920kv",
    name: "2212-920 KV Brushless DC Motor (drone class)",
    metadata: {
      manufacturer: "Various (hobby standard)",
      manufacturerPartNumber: "2212-920KV",
      category: "aerial_underwater",
      subcategory: "outrunner BLDC",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 7.4,
      voltageMax: 11.1,
    },
    mechanical: {
      massKg: 0.055,
    },
    provenance: { electrical: EST, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:prop-1045",
    name: "10×4.5 Propeller Pair (CW/CCW)",
    metadata: {
      manufacturer: "APC Propeller (and clones)",
      manufacturerPartNumber: "1045",
      category: "aerial_underwater",
      subcategory: "propeller",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.015,
      dimensionsMm: { length: 254, width: 254, height: 10 },
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },

  // -------------------------------------------------------------------------
  // pneumatics / hydraulics / industrial / soft / manufacturing / safety /
  // lab_instruments / maintenance_tools
  // -------------------------------------------------------------------------
  {
    id: "rc:comp:sc32-cylinder",
    name: "Pneumatic Cylinder SC32×100 (bore 32, stroke 100)",
    metadata: {
      manufacturer: "Various (SC series)",
      manufacturerPartNumber: "SC32-100",
      category: "pneumatics",
      subcategory: "compact cylinder",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.5,
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:hyd-cylinder-40-200",
    name: "Hydraulic Cylinder (bore 40, stroke 200)",
    metadata: {
      manufacturer: "Various (tie-rod standard)",
      manufacturerPartNumber: "HCYD-40-200",
      category: "hydraulics",
      subcategory: "tie-rod cylinder",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 6,
    },
    provenance: { electrical: UNK, mechanical: EST, availability: UNK },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:iso9409-flange",
    name: "ISO 9409-1-50-4-M6 End-Effector Flange",
    metadata: {
      manufacturer: "ISO (standard)",
      manufacturerPartNumber: "9409-1-50-4-M6",
      category: "industrial_robotics",
      subcategory: "mounting flange",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.15,
      dimensionsMm: { length: 80, width: 80, height: 20 },
    },
    provenance: { electrical: UNK, mechanical: E, availability: UNK },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:silicone-tube-id6",
    name: "Silicone Tubing (ID 6 mm × 1 m, platinum-cure)",
    metadata: {
      manufacturer: "Various (silicone standard)",
      manufacturerPartNumber: "SIL-TUBE-ID6",
      category: "soft_robotics",
      subcategory: "soft actuator tubing",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.06,
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:mk8-nozzle-04",
    name: "MK8 3D Printer Nozzle (0.4 mm, brass)",
    metadata: {
      manufacturer: "Various (MK8 standard)",
      manufacturerPartNumber: "MK8-0.4",
      category: "manufacturing_equipment",
      subcategory: "extrusion nozzle",
      lifecycleStatus: "active",
    },
    mechanical: {
      massKg: 0.005,
      dimensionsMm: { length: 15, width: 6, height: 6 },
    },
    provenance: { electrical: UNK, mechanical: EST, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:estop-22",
    name: "Emergency Stop Mushroom Switch (22 mm, latching)",
    metadata: {
      manufacturer: "Various (22 mm standard)",
      manufacturerPartNumber: "ESTOP-22",
      category: "safety_systems",
      subcategory: "emergency stop",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMax: 240,
      currentMaxContinuous: 5,
    },
    mechanical: {
      massKg: 0.015,
    },
    provenance: { electrical: EST, mechanical: E, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:rigol-ds1054z",
    name: "Rigol DS1054Z Digital Oscilloscope (50 MHz, 4 ch)",
    metadata: {
      manufacturer: "Rigol",
      manufacturerPartNumber: "DS1054Z",
      category: "lab_instruments",
      subcategory: "digital oscilloscope",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 100,
      voltageMax: 240,
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
  {
    id: "rc:comp:pinecil-v2",
    name: "Pinecil v2 Soldering Iron",
    metadata: {
      manufacturer: "Pine64",
      manufacturerPartNumber: "Pinecil-v2",
      category: "maintenance_tools",
      subcategory: "soldering iron",
      lifecycleStatus: "active",
    },
    electrical: {
      voltageMin: 12,
      voltageMax: 24,
    },
    provenance: { electrical: E, mechanical: UNK, availability: D },
    revisionHistory: [expandRev],
  },
];

export function buildSeedCatalog(): PartsCatalog {
  const catalog = new PartsCatalog();
  for (const c of SEED_COMPONENTS) catalog.register(c);
  return catalog;
}

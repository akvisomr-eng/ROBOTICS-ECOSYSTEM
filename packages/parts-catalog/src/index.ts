/**
 * parts-catalog — in-memory component catalog with provenance tracking.
 *
 * Seed data uses only widely published, well-known figures. Every attribute
 * block carries a provenance status; estimated/unknown values are never
 * presented as verified.
 */

import type { Component, PartCategory, ProvenanceStatus } from "@robotics/shared-types";
import { RoboticsError } from "@robotics/robotics-core";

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
// Seed components — well-known published parts
// ---------------------------------------------------------------------------

export function buildSeedCatalog(): PartsCatalog {
  const catalog = new PartsCatalog();

  const seed: Component[] = [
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
        electrical: "manufacturer_supplied",
        mechanical: "manufacturer_supplied",
        availability: "distributor_supplied",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "community_contributed",
        mechanical: "estimated",
        availability: "unknown",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "community_contributed",
        mechanical: "community_contributed",
        availability: "distributor_supplied",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "community_contributed",
        mechanical: "community_contributed",
        availability: "distributor_supplied",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "unknown",
        mechanical: "manufacturer_supplied",
        availability: "distributor_supplied",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "estimated",
        mechanical: "community_contributed",
        availability: "distributor_supplied",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "manufacturer_supplied",
        mechanical: "manufacturer_supplied",
        availability: "distributor_supplied",
      },
      verifiedSources: ["https://www.st.com/resource/en/datasheet/vl53l0x.pdf"],
      lastVerifiedAt: "2026-12-15T00:00:00.000Z",
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "manufacturer_supplied",
        mechanical: "manufacturer_supplied",
        availability: "distributor_supplied",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "manufacturer_supplied",
        mechanical: "community_contributed",
        availability: "distributor_supplied",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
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
        electrical: "manufacturer_supplied",
        mechanical: "manufacturer_supplied",
        availability: "distributor_supplied",
      },
      revisionHistory: [{ revision: "1.0", changedAt: "2026-12-15T00:00:00.000Z", note: "initial seed" }],
    },
  ];

  for (const c of seed) catalog.register(c);
  return catalog;
}

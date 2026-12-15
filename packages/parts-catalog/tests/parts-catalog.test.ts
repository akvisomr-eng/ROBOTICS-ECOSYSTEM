import { describe, it, expect, beforeEach } from "vitest";
import { buildSeedCatalog, PartsCatalog } from "@robotics/parts-catalog";
import { RoboticsError } from "@robotics/robotics-core";
import type { Component } from "@robotics/shared-types";

describe("PartsCatalog", () => {
  let catalog: PartsCatalog;

  beforeEach(() => {
    catalog = buildSeedCatalog();
  });

  it("registers seed components", () => {
    expect(catalog.size()).toBeGreaterThanOrEqual(10);
    expect(catalog.get("rc:comp:esp32-wroom-32")).toBeDefined();
  });

  it("requires manufacturer + part number", () => {
    const bad: Component = {
      id: "rc:comp:bad",
      name: "Bad",
      metadata: {
        manufacturer: "",
        manufacturerPartNumber: "",
        category: "motors",
        lifecycleStatus: "unknown",
      },
      provenance: { electrical: "unknown", mechanical: "unknown", availability: "unknown" },
      revisionHistory: [],
    };
    expect(() => catalog.register(bad)).toThrow(RoboticsError);
  });

  it("rejects duplicate ids", () => {
    const dup: Component = {
      id: "rc:comp:esp32-wroom-32",
      name: "Dup",
      metadata: {
        manufacturer: "X",
        manufacturerPartNumber: "Y",
        category: "motors",
        lifecycleStatus: "unknown",
      },
      provenance: { electrical: "unknown", mechanical: "unknown", availability: "unknown" },
      revisionHistory: [],
    };
    expect(() => catalog.register(dup)).toThrow(/already registered/);
  });

  it("searches by text and category", () => {
    const hits = catalog.search({ text: "esp32" });
    expect(hits.some((c) => c.id === "rc:comp:esp32-wroom-32")).toBe(true);

    const motors = catalog.search({ category: "motors" });
    expect(motors.every((c) => c.metadata.category === "motors")).toBe(true);
    expect(motors.length).toBeGreaterThan(0);
  });

  it("every seed component carries provenance", () => {
    for (const c of catalog.search({})) {
      expect(c.provenance).toBeDefined();
      expect(c.revisionHistory.length).toBeGreaterThan(0);
    }
  });

  it("never fabricates prices on seed data", () => {
    for (const c of catalog.search({})) {
      // Seed parts must not claim prices without a source.
      if (c.metadata.priceIndicative) {
        expect(c.metadata.priceIndicative.source.length).toBeGreaterThan(0);
      }
    }
  });
});

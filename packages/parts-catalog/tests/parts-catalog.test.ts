import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildSeedCatalog, PartsCatalog } from "@robotics/parts-catalog";
import { PART_CATEGORIES } from "@robotics/shared-types";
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

  it("ships the expanded catalog across all 30 categories", () => {
    expect(catalog.size()).toBe(97);
    const covered = new Set(catalog.search({}).map((c) => c.metadata.category));
    for (const cat of PART_CATEGORIES) {
      expect(covered.has(cat), `category ${cat} has no components`).toBe(true);
    }
  });

  it("declares no prices without a source", () => {
    for (const c of catalog.search({})) {
      expect(c.metadata.priceIndicative).toBeUndefined();
    }
  });

  it("seed SQL stays in parity with the TypeScript seed", () => {
    const sql = fs.readFileSync(
      path.resolve(__dirname, "../../../supabase/seed/seed_components.sql"),
      "utf8",
    );
    const sqlIds = new Set(
      [...sql.matchAll(/\('(rc:comp:[^']+)'/g)].map((m) => m[1]),
    );
    const tsIds = new Set(catalog.search({}).map((c) => c.id));
    expect(sqlIds.size).toBe(tsIds.size);
    for (const id of tsIds) expect(sqlIds.has(id), `SQL seed missing ${id}`).toBe(true);
    for (const id of sqlIds) expect(tsIds.has(id), `SQL seed has stale ${id}`).toBe(true);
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

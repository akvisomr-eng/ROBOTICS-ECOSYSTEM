/**
 * robot-builder — assembly model validation and BOM generation.
 *
 * The BOM is derived strictly from assembly + catalog data. Prices are only
 * summed when every line carries a known price; otherwise totalPrice is null
 * and caveats explain why.
 */

import type {
  Assembly,
  AssemblyIssue,
  AssemblyValidation,
  BillOfMaterials,
  BomLine,
  Component,
  PartCategory,
  ElectricalNet,
  MechanicalJoint,
  PlacedComponent,
} from "@robotics/shared-types";
import { PartsCatalog } from "@robotics/parts-catalog";
import { RoboticsError } from "@robotics/robotics-core";

export function validateAssembly(assembly: Assembly, catalog: PartsCatalog): AssemblyValidation {
  const issues: AssemblyIssue[] = [];

  if (assembly.components.length === 0) {
    issues.push({ severity: "error", code: "EMPTY_ASSEMBLY", message: "Assembly has no components." });
  }

  const instanceIds = new Set<string>();
  for (const pc of assembly.components) {
    if (instanceIds.has(pc.instanceId)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_INSTANCE",
        message: `Duplicate instance id ${pc.instanceId}.`,
        componentIds: [pc.componentId],
      });
    }
    instanceIds.add(pc.instanceId);
    if (!catalog.get(pc.componentId)) {
      issues.push({
        severity: "error",
        code: "UNKNOWN_COMPONENT",
        message: `Component ${pc.componentId} not found in catalog.`,
        componentIds: [pc.componentId],
      });
    }
  }

  for (const j of assembly.joints) {
    if (!instanceIds.has(j.parentInstanceId) || !instanceIds.has(j.childInstanceId)) {
      issues.push({
        severity: "error",
        code: "DANGLING_JOINT",
        message: `Joint ${j.id} references missing instance(s).`,
      });
    }
    if (j.parentInstanceId === j.childInstanceId) {
      issues.push({
        severity: "error",
        code: "SELF_JOINT",
        message: `Joint ${j.id} connects an instance to itself.`,
      });
    }
    if ((j.kind === "revolute" || j.kind === "prismatic") && !j.limitsDeg) {
      issues.push({
        severity: "warning",
        code: "JOINT_WITHOUT_LIMITS",
        message: `Movable joint ${j.id} (${j.kind}) has no limits — simulation may allow unsafe travel.`,
      });
    }
  }

  for (const net of assembly.nets) {
    const missing = net.memberInstanceIds.filter((id) => !instanceIds.has(id));
    if (missing.length > 0) {
      issues.push({
        severity: "error",
        code: "DANGLING_NET",
        message: `Net ${net.name} references missing instance(s): ${missing.join(", ")}.`,
      });
    }
    if (net.memberInstanceIds.length < 2) {
      issues.push({
        severity: "warning",
        code: "SINGLE_MEMBER_NET",
        message: `Net ${net.name} has fewer than 2 members — it connects nothing.`,
      });
    }
    if (net.nominalVoltageV === null) {
      issues.push({
        severity: "warning",
        code: "NET_VOLTAGE_UNKNOWN",
        message: `Net ${net.name} has unknown nominal voltage; electrical validation deferred.`,
      });
    }
  }

  // Mechanical graph: warn when some components are not attached by any joint.
  if (assembly.joints.length > 0 && assembly.components.length > 1) {
    const attached = new Set<string>();
    for (const j of assembly.joints) {
      attached.add(j.parentInstanceId);
      attached.add(j.childInstanceId);
    }
    const orphans = assembly.components.filter((c) => !attached.has(c.instanceId));
    if (orphans.length > 0) {
      issues.push({
        severity: "warning",
        code: "FLOATING_COMPONENTS",
        message: `${orphans.length} component(s) not connected by any joint: ${orphans
          .map((o) => o.instanceId)
          .join(", ")}.`,
        componentIds: orphans.map((o) => o.componentId),
      });
    }
  }

  return { valid: !issues.some((i) => i.severity === "error"), issues };
}

export function generateBom(assembly: Assembly, catalog: PartsCatalog): BillOfMaterials {
  const counts = new Map<string, number>();
  for (const pc of assembly.components) {
    counts.set(pc.componentId, (counts.get(pc.componentId) ?? 0) + 1);
  }

  const caveats: string[] = [];
  const lines: BomLine[] = [];
  let allPriced = true;

  for (const [componentId, quantity] of [...counts.entries()].sort()) {
    const component: Component | undefined = catalog.get(componentId);
    if (!component) {
      throw new RoboticsError(
        "UNKNOWN_COMPONENT",
        `cannot price unknown component ${componentId}`,
      );
    }
    const price = component.metadata.priceIndicative ?? null;
    if (!price) {
      allPriced = false;
      caveats.push(`${component.metadata.manufacturerPartNumber}: no known price — excluded from total.`);
    }
    lines.push({
      componentId,
      name: component.name,
      manufacturer: component.metadata.manufacturer,
      manufacturerPartNumber: component.metadata.manufacturerPartNumber,
      quantity,
      unitPrice: price,
      lineTotal: price ? { amount: Math.round(price.amount * quantity * 100) / 100, currency: price.currency } : null,
      provenance: component.provenance.availability,
    });
  }

  let totalPrice: BillOfMaterials["totalPrice"] = null;
  if (allPriced && lines.length > 0) {
    const currency = lines[0].unitPrice!.currency;
    const consistent = lines.every((l) => l.unitPrice!.currency === currency);
    if (consistent) {
      const sum = lines.reduce((s, l) => s + l.lineTotal!.amount, 0);
      totalPrice = { amount: Math.round(sum * 100) / 100, currency };
    } else {
      caveats.push("Mixed currencies — per-currency totals required.");
    }
  } else if (lines.length > 0) {
    caveats.push("Total price omitted because at least one line is unpriced.");
  }

  return {
    assemblyId: assembly.id,
    generatedAt: new Date().toISOString(),
    lines,
    totalPrice,
    caveats: [...new Set(caveats)],
  };
}

/** CSV export for procurement. */
export function bomToCsv(bom: BillOfMaterials): string {
  const header = [
    "component_id",
    "name",
    "manufacturer",
    "part_number",
    "quantity",
    "unit_price",
    "currency",
    "line_total",
    "price_provenance",
  ];
  const rows = bom.lines.map((l) =>
    [
      l.componentId,
      csvEscape(l.name),
      csvEscape(l.manufacturer),
      csvEscape(l.manufacturerPartNumber),
      String(l.quantity),
      l.unitPrice ? l.unitPrice.amount.toFixed(2) : "",
      l.unitPrice ? l.unitPrice.currency : "",
      l.lineTotal ? l.lineTotal.amount.toFixed(2) : "",
      l.provenance,
    ].join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

function csvEscape(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

// ---------------------------------------------------------------------------
// Assembly Studio — placement-derived assembly construction (deterministic).
// ---------------------------------------------------------------------------

/** Role slot a catalog category lands in on the Assembly Studio build sheet. */
export type StudioSlot =
  | "board"      // control board (dev_boards / compute) — the script-running part
  | "driver"     // motor controllers / drivers
  | "motor"      // motors & actuators
  | "sensor"     // rangefinders, inertial / position sensors, cameras, force sensors, safety
  | "power"      // power systems (battery, regulators)
  | "mobility"   // wheels, tracks
  | "chassis"    // mechanical frames
  | "other";     // everything else (transmission, fasteners, interconnects, …)

const SLOT_BY_CATEGORY: Record<PartCategory, StudioSlot> = {
  dev_boards: "board",
  compute: "board",
  motor_controllers: "driver",
  motors: "motor",
  actuators: "motor",
  rangefinders: "sensor",
  inertial_sensors: "sensor",
  position_sensors: "sensor",
  cameras: "sensor",
  force_environment_sensors: "sensor",
  safety_systems: "sensor",
  power_systems: "power",
  mobility: "mobility",
  mechanical_frames: "chassis",
  transmission: "other",
  fasteners: "other",
  passives_semiconductors: "other",
  pcb_interconnect: "other",
  communication: "other",
  pneumatics: "other",
  hydraulics: "other",
  end_effectors: "other",
  industrial_robotics: "other",
  humanoid_components: "other",
  quadruped_components: "other",
  aerial_underwater: "other",
  soft_robotics: "other",
  manufacturing_equipment: "other",
  lab_instruments: "other",
  maintenance_tools: "other",
};

export function studioSlotForCategory(category: PartCategory): StudioSlot {
  return SLOT_BY_CATEGORY[category] ?? "other";
}

export interface StudioPlacement {
  instanceId: string;
  componentId: string;
}

/** Deterministic schematic placement map (documented, NOT to scale). */
const SLOT_POSITION_MM: Record<StudioSlot, { x: number; y: number; z: number }> = {
  board: { x: 0, y: -10, z: 18 },
  driver: { x: -60, y: 0, z: 14 },
  motor: { x: 70, y: 0, z: 16 },
  sensor: { x: 0, y: 70, z: 16 },
  power: { x: 0, y: -80, z: 8 },
  mobility: { x: 70, y: -20, z: 5 },
  chassis: { x: 0, y: 0, z: 4 },
  other: { x: -60, y: 60, z: 12 },
};

function schematicPosition(slot: StudioSlot, indexInSlot: number): { x: number; y: number; z: number } {
  const base = SLOT_POSITION_MM[slot];
  const spread = indexInSlot * 26;
  if (slot === "motor" || slot === "mobility") {
    // alternate left/right rows
    return { x: base.x * (indexInSlot % 2 === 0 ? 1 : -1), y: base.y, z: base.z };
  }
  return { x: base.x + spread, y: base.y, z: base.z };
}

/**
 * Derive a full Assembly from user placements on the build sheet. Pure + deterministic.
 *
 * - Positions are schematic-only (documented grid, not to scale): this is a
 *   validation + BOM model, not a CAD model.
 * - Joints attach every non-board component to the first placed board (or to
 *   the first component when no board is placed yet) so validation can flag
 *   floating parts.
 * - Nets come from the placed roles:
 *     POWER net: board + power + drivers (nominal voltage = battery datasheet
 *       voltage max — derived, honestly labelled as a draft).
 *     BUS net: board + sensors (voltage left null — verify against the board's
 *       actual bus level).
 */
export function buildStudioAssembly(opts: {
  placements: StudioPlacement[];
  catalog: PartsCatalog;
  revision?: number;
  name?: string;
  robotType?: string;
}): Assembly {
  const { placements, catalog } = opts;
  const revision = opts.revision ?? 1;
  const name = opts.name ?? "Studio Build";
  const robotType = opts.robotType ?? "studio_build";

  const firstBoard = placements.find((p) => {
    const c = catalog.get(p.componentId);
    return c && studioSlotForCategory(c.metadata.category) === "board";
  });
  const boardInstanceId = firstBoard?.instanceId ?? placements[0]?.instanceId;

  const counters = new Map<string, number>();
  const components: PlacedComponent[] = [];
  for (const p of placements) {
    const c = catalog.get(p.componentId);
    if (!c) continue;
    const slot = studioSlotForCategory(c.metadata.category);
    const idx = counters.get(slot) ?? 0;
    counters.set(slot, idx + 1);
    const pos = schematicPosition(slot, idx);
    components.push({
      instanceId: p.instanceId,
      componentId: p.componentId,
      positionMm: { x: pos.x, y: pos.y, z: pos.z },
      rotationDeg: { roll: 0, pitch: 0, yaw: 0 },
    });
  }

  const joints: MechanicalJoint[] = [];
  const parent = boardInstanceId;
  for (const pc of components) {
    if (boardInstanceId && pc.instanceId === boardInstanceId) continue;
    if (!parent || pc.instanceId === parent) continue;
    joints.push({
      id: `j-${parent}-${pc.instanceId}`,
      kind: "rigid",
      parentInstanceId: parent,
      childInstanceId: pc.instanceId,
    });
  }

  const nets: ElectricalNet[] = [];
  const powerParts = placements
    .map((p) => ({ p, c: catalog.get(p.componentId) }))
    .filter(({ c }) => c && studioSlotForCategory(c.metadata.category) === "power");
  const boardMembers = placements.filter((p) => {
    const c = catalog.get(p.componentId);
    return c && studioSlotForCategory(c.metadata.category) === "board";
  });
  const driverMembers = placements.filter((p) => {
    const c = catalog.get(p.componentId);
    return c && studioSlotForCategory(c.metadata.category) === "driver";
  });
  if (powerParts.length > 0 || boardMembers.length > 0) {
    const battery = powerParts[0]?.c;
    const members = [
      ...boardMembers.map((p) => p.instanceId),
      ...powerParts.map(({ p }) => p.instanceId),
      ...driverMembers.map((p) => p.instanceId),
    ];
    if (members.length >= 2) {
      nets.push({
        id: "net-power",
        name: `POWER${battery?.electrical?.voltageMax ? `_${battery.electrical.voltageMax.toFixed(1)}V` : ""}`,
        memberInstanceIds: members,
        nominalVoltageV: battery?.electrical?.voltageMax ?? null,
      });
    }
  }
  const sensorMembers = placements.filter((p) => {
    const c = catalog.get(p.componentId);
    return c && studioSlotForCategory(c.metadata.category) === "sensor";
  });
  if (boardMembers.length > 0 && sensorMembers.length > 0) {
    nets.push({
      id: "net-bus",
      name: "BUS_I2C",
      memberInstanceIds: [...boardMembers.map((p) => p.instanceId), ...sensorMembers.map((p) => p.instanceId)],
      // honest: verify the bus voltage against the board + sensor datasheets
      nominalVoltageV: null,
    });
  }

  return {
    id: "asm_studio_build",
    name,
    robotType,
    revision,
    components,
    joints,
    nets,
  };
}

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

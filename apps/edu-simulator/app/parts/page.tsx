"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import { PART_CATEGORIES, type PartCategory, type ProvenanceStatus } from "@robotics/shared-types";

const PROVENANCE_LABEL: Record<ProvenanceStatus, string> = {
  verified: "verified",
  manufacturer_supplied: "manufacturer",
  distributor_supplied: "distributor",
  community_contributed: "community",
  estimated: "estimated",
  unknown: "unknown",
};

function PartsContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "";

  const catalog = buildSeedCatalog();
  const results = catalog.search({
    text: q || undefined,
    category: category ? (category as PartCategory) : undefined,
  });

  return (
    <>
      <h1>Parts Lab</h1>
      <p className="lead">
        Search the component catalog. Every technical block carries a provenance label — estimated
        data is never shown as verified.
      </p>

      <form className="inline" method="GET">
        <input
          type="text"
          name="q"
          placeholder="Search: esp32, stepper, bearing…"
          defaultValue={q}
        />
        <select name="category" defaultValue={category}>
          <option value="">All categories</option>
          {PART_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <button type="submit">Search</button>
      </form>

      <p className="lead" style={{ fontSize: "0.85rem" }}>
        {results.length} result(s) of {catalog.size()} components.
      </p>

      <table>
        <thead>
          <tr>
            <th>Component</th>
            <th>Manufacturer</th>
            <th>Part number</th>
            <th>Category</th>
            <th>Key specs</th>
            <th>Provenance (E / M / A)</th>
          </tr>
        </thead>
        <tbody>
          {results.map((c) => {
            const specs: string[] = [];
            if (c.electrical?.voltageMin !== undefined && c.electrical?.voltageMax !== undefined) {
              specs.push(`${c.electrical.voltageMin}–${c.electrical.voltageMax} V`);
            }
            if (c.electrical?.currentMaxContinuous !== undefined) {
              specs.push(`≤${c.electrical.currentMaxContinuous} A cont.`);
            }
            if (c.mechanical?.torqueRated !== undefined) {
              specs.push(`${c.mechanical.torqueRated} N·m rated`);
            }
            if (c.mechanical?.massKg !== undefined) specs.push(`${c.mechanical.massKg} kg`);
            if (c.electrical?.supportedProtocols?.length) {
              specs.push(c.electrical.supportedProtocols.join("/"));
            }
            return (
              <tr key={c.id}>
                <td>
                  <strong>{c.name}</strong>
                  <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                    {c.metadata.lifecycleStatus.replace(/_/g, " ")}
                  </div>
                </td>
                <td>{c.metadata.manufacturer}</td>
                <td>{c.metadata.manufacturerPartNumber}</td>
                <td>{c.metadata.category.replace(/_/g, " ")}</td>
                <td>{specs.join(" · ") || "—"}</td>
                <td>
                  <span
                    className={
                      "badge " +
                      (c.provenance.electrical === "manufacturer_supplied" ||
                      c.provenance.electrical === "verified"
                        ? "ok"
                        : c.provenance.electrical === "estimated" ||
                            c.provenance.electrical === "unknown"
                          ? "warn"
                          : "")
                    }
                  >
                    {PROVENANCE_LABEL[c.provenance.electrical]}
                  </span>{" "}
                  <span className="badge">{PROVENANCE_LABEL[c.provenance.mechanical]}</span>{" "}
                  <span className="badge">{PROVENANCE_LABEL[c.provenance.availability]}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

export default function PartsLabPage() {
  return (
    <Suspense fallback={<p className="lead">Loading catalog…</p>}>
      <PartsContent />
    </Suspense>
  );
}

"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { evaluateCompatibility } from "@robotics/component-compatibility";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import type { CompatibilityStatus } from "@robotics/shared-types";

const STATUS_CLASS: Record<CompatibilityStatus, string> = {
  compatible: "ok",
  compatible_with_conditions: "warn",
  warning: "warn",
  incompatible: "err",
  unknown_not_verified: "mute",
};

const DEFAULT_SELECTION = [
  "rc:comp:esp32-wroom-32",
  "rc:comp:tb6612fng-driver",
  "rc:comp:nema17-42bygh",
];

function CompatibilityContent() {
  const searchParams = useSearchParams();
  const raw = searchParams.getAll("parts");
  const catalog = buildSeedCatalog();
  const all = catalog.search({});

  const selectedIds = (raw.length > 0 ? raw : DEFAULT_SELECTION).filter((id) =>
    catalog.get(id),
  );

  const report = evaluateCompatibility({
    subject:
      selectedIds
        .map((id) => catalog.require(id).metadata.manufacturerPartNumber)
        .join(" + ") || "empty selection",
    components: selectedIds.map((id) => catalog.require(id)),
  });

  return (
    <>
      <h1>Compatibility Engine</h1>
      <p className="lead">
        Select components and run the rule set. Every finding shows the rule id, the exact inputs
        used, an explanation and a remediation — verdicts are traceable, never black-box.
      </p>

      <form className="inline" method="GET">
        {all.map((c) => (
          <label
            key={c.id}
            style={{ display: "flex", gap: "0.35rem", alignItems: "center", fontSize: "0.85rem" }}
          >
            <input
              type="checkbox"
              name="parts"
              value={c.id}
              defaultChecked={selectedIds.includes(c.id)}
            />
            {c.metadata.manufacturerPartNumber}
          </label>
        ))}
        <button type="submit">Run checks</button>
      </form>

      <div className="card">
        <span className={"badge " + STATUS_CLASS[report.overallStatus]}>
          {report.overallStatus.replace(/_/g, " ")}
        </span>
        <h3>
          {report.subject || "—"} <span className="muted">· generated {report.generatedAt}</span>
        </h3>

        <table>
          <thead>
            <tr>
              <th style={{ width: "14%" }}>Rule</th>
              <th style={{ width: "14%" }}>Status</th>
              <th>Explanation</th>
              <th>Recommendation</th>
              <th style={{ width: "24%" }}>Inputs used</th>
            </tr>
          </thead>
          <tbody>
            {report.findings.map((f) => (
              <tr key={f.ruleId}>
                <td>
                  <code>{f.ruleId}</code>
                </td>
                <td>
                  <span className={"badge " + STATUS_CLASS[f.status]}>
                    {f.status.replace(/_/g, " ")}
                  </span>
                </td>
                <td className="explanation">{f.explanation}</td>
                <td className="explanation">{f.recommendation}</td>
                <td>
                  <pre style={{ margin: 0, fontSize: "0.72rem" }}>
                    {JSON.stringify(f.inputs, null, 1)}
                  </pre>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function CompatibilityPage() {
  return (
    <Suspense fallback={<p className="lead">Loading compatibility engine…</p>}>
      <CompatibilityContent />
    </Suspense>
  );
}

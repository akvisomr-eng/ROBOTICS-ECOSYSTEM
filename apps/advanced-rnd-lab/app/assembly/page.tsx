"use client";

import { validateAssembly, generateBom, bomToCsv } from "@robotics/robot-builder";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import { referenceAssembly } from "../../lib/reference-assembly";
import { useI18n } from "@robotics/i18n/client";

export default function AssemblyPage() {
  const { t } = useI18n();
  const catalog = buildSeedCatalog();
  const assembly = referenceAssembly();
  const validation = validateAssembly(assembly, catalog);
  const bom = generateBom(assembly, catalog);
  const csv = bomToCsv(bom);

  return (
    <>
      <h1>{t("assembly.title")}</h1>
      <p className="lead">{t("assembly.lead")}</p>

      <div className="grid">
        <div className="card">
          <span className={"badge " + (validation.valid ? "ok" : "err")}>
            {validation.valid ? t("assembly.valid") : t("assembly.invalid")}
          </span>
          <h3>{t("assembly.heading", { name: assembly.name })}</h3>
          <p>
            {t("assembly.stats", {
              components: assembly.components.length,
              joints: assembly.joints.length,
              nets: assembly.nets.length,
              rev: assembly.revision,
            })}
          </p>
        </div>
        <div className="card">
          <span className="badge mute">{t("assembly.bomLines", { n: bom.lines.length })}</span>
          <h3>
            {t("assembly.total")}{" "}
            {bom.totalPrice
              ? `${bom.totalPrice.amount.toFixed(2)} ${bom.totalPrice.currency}`
              : t("assembly.notAvailable")}
          </h3>
          <p>{bom.caveats.length ? bom.caveats.join(" · ") : t("assembly.allPriced")}</p>
        </div>
      </div>

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>{t("assembly.validationTitle")}</h2>
      <table>
        <thead>
          <tr>
            <th style={{ width: "10%" }}>{t("assembly.thSeverity")}</th>
            <th style={{ width: "24%" }}>{t("assembly.thCode")}</th>
            <th>{t("assembly.thMessage")}</th>
          </tr>
        </thead>
        <tbody>
          {validation.issues.length === 0 ? (
            <tr>
              <td colSpan={3} className="muted">
                {t("assembly.noIssues")}
              </td>
            </tr>
          ) : (
            validation.issues.map((issue, i) => (
              <tr key={`${issue.code}-${i}`}>
                <td>
                  <span className={"badge " + (issue.severity === "error" ? "err" : "warn")}>
                    {issue.severity}
                  </span>
                </td>
                <td>
                  <code>{issue.code}</code>
                </td>
                <td>{issue.message}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>{t("assembly.bomTitle")}</h2>
      <table>
        <thead>
          <tr>
            <th>{t("assembly.thQty")}</th>
            <th>{t("assembly.thPartNumber")}</th>
            <th>{t("assembly.thManufacturer")}</th>
            <th>{t("assembly.thDescription")}</th>
            <th>{t("assembly.thUnitPrice")}</th>
            <th>{t("assembly.thLineTotal")}</th>
            <th>{t("assembly.thAvailProv")}</th>
          </tr>
        </thead>
        <tbody>
          {bom.lines.map((l) => (
            <tr key={l.componentId}>
              <td>{l.quantity}</td>
              <td>
                <code>{l.manufacturerPartNumber}</code>
              </td>
              <td>{l.manufacturer}</td>
              <td>{l.name}</td>
              <td>{l.unitPrice ? `${l.unitPrice.amount.toFixed(2)} ${l.unitPrice.currency}` : "—"}</td>
              <td>{l.lineTotal ? `${l.lineTotal.amount.toFixed(2)} ${l.lineTotal.currency}` : "—"}</td>
              <td>
                <span className={"badge " + (l.provenance === "unknown" ? "mute" : "")}>
                  {l.provenance.replace(/_/g, " ")}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>{t("assembly.csvTitle")}</h2>
      <pre>{csv}</pre>
    </>
  );
}

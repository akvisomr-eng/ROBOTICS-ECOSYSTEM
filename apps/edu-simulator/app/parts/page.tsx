"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import { PART_CATEGORIES, type PartCategory, type ProvenanceStatus } from "@robotics/shared-types";
import { useI18n } from "@robotics/i18n/client";

function PartsContent() {
  const { t } = useI18n();
  const PROVENANCE_LABEL: Record<ProvenanceStatus, string> = {
    verified: t("prov.verified"),
    manufacturer_supplied: t("prov.manufacturer_supplied"),
    distributor_supplied: t("prov.distributor_supplied"),
    community_contributed: t("prov.community_contributed"),
    estimated: t("prov.estimated"),
    unknown: t("prov.unknown"),
  };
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
      <h1>{t("parts.title")}</h1>
      <p className="lead">{t("parts.lead")}</p>

      <form className="inline" method="GET">
        <input
          type="text"
          name="q"
          placeholder={t("parts.placeholder")}
          defaultValue={q}
        />
        <select name="category" defaultValue={category}>
          <option value="">{t("parts.allCats")}</option>
          {PART_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <button type="submit">{t("parts.submit")}</button>
      </form>

      <p className="lead" style={{ fontSize: "0.85rem" }}>
        {t("parts.count", { n: results.length, m: catalog.size() })}
      </p>

      <table>
        <thead>
          <tr>
            <th>{t("parts.thComponent")}</th>
            <th>{t("parts.thManufacturer")}</th>
            <th>{t("parts.thPartNumber")}</th>
            <th>{t("parts.thCategory")}</th>
            <th>{t("parts.thSpecs")}</th>
            <th>{t("parts.thProvenance")}</th>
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

function LoadingText() {
  const { t } = useI18n();
  return <p className="lead">{t("parts.loading")}</p>;
}

export default function PartsLabPage() {
  return (
    <Suspense fallback={<LoadingText />}>
      <PartsContent />
    </Suspense>
  );
}

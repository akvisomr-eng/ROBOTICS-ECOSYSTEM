"use client";

import Link from "next/link";
import { listTemplates, registerBuiltinTemplates } from "@robotics/command-library";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import { useI18n } from "@robotics/i18n/client";

registerBuiltinTemplates();

const LEVEL_IDS = ["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"] as const;

export default function DashboardPage() {
  const { t } = useI18n();
  const catalog = buildSeedCatalog();
  const templates = listTemplates();

  return (
    <>
      <h1>{t("home.title")}</h1>
      <p className="lead">{t("home.lead")}</p>

      <div className="grid">
        <div className="card">
          <span className="badge">{t("home.badgeWorkflows", { n: templates.length })}</span>
          <h3>{t("home.card1Title")}</h3>
          <p>{t("home.card1Desc")}</p>
        </div>
        <div className="card">
          <span className="badge">{t("home.badgeParts", { n: catalog.size() })}</span>
          <h3>{t("home.card2Title")}</h3>
          <p>{t("home.card2Desc")}</p>
        </div>
        <div className="card">
          <span className="badge ok">{t("home.badgeSafety")}</span>
          <h3>{t("home.card3Title")}</h3>
          <p>{t("home.card3Desc")}</p>
        </div>
      </div>

      <h2 style={{ marginTop: "2rem", fontSize: "1.15rem" }}>{t("home.levelsTitle")}</h2>
      <div className="grid">
        {LEVEL_IDS.map((id) => (
          <div className="card" key={id}>
            <span className="badge">{id}</span>
            <h3>{t(`level.${id}.name`)}</h3>
            <p>{t(`level.${id}.desc`)}</p>
          </div>
        ))}
      </div>

      <p style={{ marginTop: "1.5rem" }}>
        {t("home.startA")}
        <Link href="/curriculum">{t("nav.curriculum")}</Link>
        {t("home.startB")}
        <Link href="/parts">{t("nav.parts")}</Link>
        {t("home.startC")}
        <Link href="/commands">{t("nav.commands")}</Link>
        {t("home.startD")}
      </p>
    </>
  );
}

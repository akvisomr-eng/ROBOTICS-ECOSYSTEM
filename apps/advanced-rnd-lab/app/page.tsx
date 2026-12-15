"use client";

import Link from "next/link";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import { useI18n } from "@robotics/i18n/client";

const MODULES = [
  {
    href: "/compatibility",
    key: "mod.compatibility",
    status: "tested" as const,
  },
  {
    href: "/assembly",
    key: "mod.assembly",
    status: "tested" as const,
  },
  {
    href: "/simulation",
    key: "mod.simulation",
    status: "tested" as const,
  },
  {
    href: "/copilot",
    key: "mod.copilot",
    status: "tested" as const,
  },
  {
    href: "#",
    key: "mod.realtime",
    status: "planned" as const,
  },
  {
    href: "#",
    key: "mod.cad",
    status: "planned" as const,
  },
  {
    href: "#",
    key: "mod.research",
    status: "planned" as const,
  },
];

export default function WorkspacePage() {
  const { t } = useI18n();
  const catalog = buildSeedCatalog();

  return (
    <>
      <h1>{t("home.title")}</h1>
      <p className="lead">
        {t("home.lead")}{" "}
        <span className="badge ok">{t("badge.tested")}</span> {t("home.leadTested")}{" "}
        <span className="badge mute">{t("badge.planned")}</span> {t("home.leadPlanned")}
      </p>

      <div className="grid">
        {MODULES.map((m) => (
          <div className="card" key={m.key}>
            <span className={"badge " + (m.status === "tested" ? "ok" : "mute")}>
              {t(`badge.${m.status}`)}
            </span>
            <h3>
              {m.href !== "#" ? (
                <Link href={m.href} style={{ color: "#5eead4", textDecoration: "none" }}>
                  {t(`${m.key}.title`)}
                </Link>
              ) : (
                t(`${m.key}.title`)
              )}
            </h3>
            <p>{t(`${m.key}.desc`)}</p>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: "1.5rem" }}>
        <span className="badge">{t("home.badgeCatalog", { n: catalog.size() })}</span>
        <h3>{t("home.partsTitle")}</h3>
        <p className="muted" style={{ marginTop: "0.5rem" }}>
          {t("home.partsDesc")}
        </p>
      </div>
    </>
  );
}

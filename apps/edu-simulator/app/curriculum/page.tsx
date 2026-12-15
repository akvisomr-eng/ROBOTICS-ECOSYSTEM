"use client";

import { listTemplates, registerBuiltinTemplates } from "@robotics/command-library";
import { useI18n } from "@robotics/i18n/client";
import type { LearningLevel } from "@robotics/shared-types";

registerBuiltinTemplates();

const ALL_LEVELS: LearningLevel[] = ["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"];

export default function CurriculumPage() {
  const { t } = useI18n();
  const templates = listTemplates();

  return (
    <>
      <h1>{t("curr.title")}</h1>
      <p className="lead">{t("curr.lead")}</p>

      <table>
        <thead>
          <tr>
            <th>{t("curr.thLevel")}</th>
            <th>{t("curr.thName")}</th>
            <th>{t("curr.thFocus")}</th>
            <th>{t("curr.thOutcomes")}</th>
            <th>{t("curr.thWorkflows")}</th>
          </tr>
        </thead>
        <tbody>
          {ALL_LEVELS.map((lv) => {
            const wfs = templates.filter((tpl) => tpl.level === lv);
            return (
              <tr key={lv}>
                <td>
                  <span className="badge">{lv}</span>
                </td>
                <td>
                  <strong>{t(`level.${lv}.name`)}</strong>
                </td>
                <td>{t(`level.${lv}.focus`)}</td>
                <td>
                  <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: "0.85rem" }}>
                    {[1, 2, 3].map((i) => (
                      <li key={i}>{t(`level.${lv}.o${i}`)}</li>
                    ))}
                  </ul>
                </td>
                <td>
                  {wfs.length === 0 ? (
                    <span className="badge warn">{t("badge.planned")}</span>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: "0.85rem" }}>
                      {wfs.map((tpl) => (
                        <li key={tpl.id}>{tpl.name}</li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

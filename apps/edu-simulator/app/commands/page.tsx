"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  compileNaturalLanguage,
  listTemplates,
  registerBuiltinTemplates,
} from "@robotics/command-library";
import { RoboticsError } from "@robotics/robotics-core";
import { useI18n } from "@robotics/i18n/client";

registerBuiltinTemplates();

function CommandContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const cmd = searchParams.get("cmd")?.trim() ?? "";

  let result:
    | { kind: "compiled"; wf: ReturnType<typeof compileNaturalLanguage> }
    | { kind: "rejected"; message: string }
    | null = null;

  if (cmd) {
    try {
      result = { kind: "compiled", wf: compileNaturalLanguage(cmd) };
    } catch (e) {
      if (e instanceof RoboticsError) {
        result = { kind: "rejected", message: e.message };
      } else {
        throw e;
      }
    }
  }

  const templates = listTemplates();

  return (
    <>
      <h1>{t("cmd.title")}</h1>
      <p className="lead">{t("cmd.lead")}</p>

      <form className="inline" method="GET">
        <input
          type="text"
          name="cmd"
          placeholder={t("cmd.placeholder")}
          defaultValue={cmd}
          style={{ minWidth: "340px" }}
        />
        <button type="submit">{t("cmd.submit")}</button>
      </form>

      {result?.kind === "rejected" && (
        <div className="rejected">
          <strong>{t("cmd.refused")}</strong> {result.message}
        </div>
      )}

      {result?.kind === "compiled" && (
        <div className="card" style={{ marginTop: "1rem" }}>
          <span className={"badge " + (result.wf.approved ? "ok" : "warn")}>
            {result.wf.approved ? t("cmd.approved") : t("cmd.rejected")}
          </span>
          <h3>
            {result.wf.templateId
              ? t("cmd.templateLabel", { id: result.wf.templateId })
              : t("cmd.noTemplate")}
          </h3>
          <div className="assumption-list">
            <strong>{t("cmd.assumptions")}</strong>
            <ul>
              {(result.wf.assumptions.length ? result.wf.assumptions : [t("cmd.none")]).map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
          {result.wf.steps.length > 0 && <pre>{JSON.stringify(result.wf.steps, null, 2)}</pre>}
          {result.wf.rejectedSteps.map((r) => (
            <div className="rejected" key={r.step.id}>
              <strong>{t("cmd.rejectedStep")}</strong> {r.reason}
            </div>
          ))}
          <p style={{ fontSize: "0.8rem", color: "#64748b", marginBottom: 0 }}>
            {t("cmd.note")}
          </p>
        </div>
      )}

      <h2 style={{ marginTop: "2rem", fontSize: "1.15rem" }}>{t("cmd.templatesTitle")}</h2>
      <table>
        <thead>
          <tr>
            <th>{t("curr.thLevel")}</th>
            <th>{t("cmd.thTemplate")}</th>
            <th>{t("cmd.thObjective")}</th>
            <th>{t("cmd.thSafety")}</th>
          </tr>
        </thead>
        <tbody>
          {templates.map((t) => (
            <tr key={t.id}>
              <td>
                <span className="badge">{t.level}</span>
              </td>
              <td>
                <strong>{t.name}</strong>
              </td>
              <td>{t.objective}</td>
              <td>
                <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: "0.82rem" }}>
                  {t.safetyConstraints.map((s) => (
                    <li key={s.id}>{s.description}</li>
                  ))}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function LoadingText() {
  const { t } = useI18n();
  return <p className="lead">{t("cmd.loading")}</p>;
}

export default function CommandLabPage() {
  return (
    <Suspense fallback={<LoadingText />}>
      <CommandContent />
    </Suspense>
  );
}

"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  compileNaturalLanguage,
  listTemplates,
  registerBuiltinTemplates,
} from "@robotics/command-library";
import { RoboticsError } from "@robotics/robotics-core";

registerBuiltinTemplates();

function CommandContent() {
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
      <h1>Command Lab</h1>
      <p className="lead">
        Write a command in natural language. It compiles into an inspectable workflow — you review
        the generated steps before anything runs. Safety rules cannot be bypassed from any
        interface.
      </p>

      <form className="inline" method="GET">
        <input
          type="text"
          name="cmd"
          placeholder="e.g. move forward 2 meters"
          defaultValue={cmd}
          style={{ minWidth: "340px" }}
        />
        <button type="submit">Compile</button>
      </form>

      {result?.kind === "rejected" && (
        <div className="rejected">
          <strong>Refused:</strong> {result.message}
        </div>
      )}

      {result?.kind === "compiled" && (
        <div className="card" style={{ marginTop: "1rem" }}>
          <span className={"badge " + (result.wf.approved ? "ok" : "warn")}>
            {result.wf.approved ? "approved for review" : "rejected by safety gate"}
          </span>
          <h3>
            {result.wf.templateId
              ? `Template: ${result.wf.templateId}`
              : "No template — safety refusal"}
          </h3>
          <div className="assumption-list">
            <strong>Assumptions:</strong>
            <ul>
              {(result.wf.assumptions.length ? result.wf.assumptions : ["none"]).map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
          {result.wf.steps.length > 0 && <pre>{JSON.stringify(result.wf.steps, null, 2)}</pre>}
          {result.wf.rejectedSteps.map((r) => (
            <div className="rejected" key={r.step.id}>
              <strong>Rejected step:</strong> {r.reason}
            </div>
          ))}
          <p style={{ fontSize: "0.8rem", color: "#64748b", marginBottom: 0 }}>
            Generated actions are shown for review. Execution always passes the safety constraint
            check and an approval step.
          </p>
        </div>
      )}

      <h2 style={{ marginTop: "2rem", fontSize: "1.15rem" }}>Published templates</h2>
      <table>
        <thead>
          <tr>
            <th>Level</th>
            <th>Template</th>
            <th>Objective</th>
            <th>Safety constraints</th>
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

export default function CommandLabPage() {
  return (
    <Suspense fallback={<p className="lead">Loading command lab…</p>}>
      <CommandContent />
    </Suspense>
  );
}

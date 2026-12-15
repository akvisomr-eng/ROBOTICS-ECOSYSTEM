"use client";

import { useState } from "react";
import {
  askCopilot,
  COPILOT_MODES,
  KNOWLEDGE_BASE,
  type CopilotMode,
  type CopilotResponse,
} from "@robotics/ai-copilot";
import { useI18n } from "@robotics/i18n/client";

export default function CopilotPage() {
  const { t } = useI18n();
  const MODE_BLURBS: Record<CopilotMode, string> = {
    teach: t("copilot.mode.teach"),
    design: t("copilot.mode.design"),
    build: t("copilot.mode.build"),
    code: t("copilot.mode.code"),
    debug: t("copilot.mode.debug"),
    test: t("copilot.mode.test"),
    research: t("copilot.mode.research"),
    autonomous: t("copilot.mode.autonomous"),
  };
  const [mode, setMode] = useState<CopilotMode>("teach");
  const [input, setInput] = useState("");
  const [tier, setTier] = useState("free_education");
  const [role, setRole] = useState("student");
  const [resp, setResp] = useState<CopilotResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    setError(null);
    try {
      setResp(
        askCopilot({
          mode,
          input,
          tier: tier as never,
          role: role as never,
          // Demo sessions run as the signed-in browser user when auth is wired;
          // anonymous demo → no actor id (autonomous safety gate will deny).
          actorUserId: null,
        }),
      );
    } catch (err) {
      setResp(null);
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <>
      <h1>{t("copilot.title")}</h1>
      <p className="lead">{t("copilot.lead")}</p>
      <p className="muted" style={{ maxWidth: "48rem", marginTop: 0, marginBottom: "0.5rem" }}>
        <strong>{t("copilot.archStrong")}</strong> {t("copilot.arch")}
      </p>

      <h2 style={{ marginTop: "1.25rem", fontSize: "1rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--rnd-muted)" }}>
        {t("copilot.askLabel")}
      </h2>
      <div className="copilot-modes" role="group" aria-label={t("copilot.askLabel")}>
        {COPILOT_MODES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className="copilot-mode"
          >
            <span className="copilot-mode-name">{m}</span>
            <span className="copilot-mode-blurb">{MODE_BLURBS[m]}</span>
            {m === "autonomous" && (
              <span className="copilot-autonomous-tag">{t("copilot.autonomousTag")}</span>
            )}
          </button>
        ))}
      </div>

      <div className="card copilot-ask">
        <label htmlFor="copilot-input" className="muted" style={{ fontSize: "0.78rem" }}>
          {t("copilot.askLabel")}
        </label>
        <textarea
          id="copilot-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={3}
          placeholder={
            mode === "design"
              ? t("copilot.placeholderDesign")
              : mode === "teach"
                ? t("copilot.placeholderTeach")
                : t("copilot.placeholderDefault")
          }
          className="copilot-textarea"
        />
        <div className="inline" style={{ marginTop: "0.75rem" }}>
          <label className="muted" style={{ fontSize: "0.78rem", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            {t("copilot.tier")}
            <select value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="free_education">free_education</option>
              <option value="professional">professional</option>
              <option value="research_lab">research_lab</option>
              <option value="enterprise">enterprise</option>
            </select>
          </label>
          <label className="muted" style={{ fontSize: "0.78rem", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            {t("copilot.role")}
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="student">student</option>
              <option value="engineer">engineer</option>
              <option value="researcher">researcher</option>
              <option value="enterprise_admin">enterprise_admin</option>
            </select>
          </label>
          <button type="button" onClick={run}>
            {t("copilot.ask")}
          </button>
        </div>
      </div>

      {error && (
        <div className="rejected" role="alert">
          <strong>{t("copilot.ask")}</strong> {error}
        </div>
      )}

      {resp && (
        <section aria-label="copilot response">
          <div className="copilot-response-head">
            <span className="badge">{resp.mode}</span>
            <span className={"badge " + (resp.confidence === "derived" ? "ok" : "warn")}>
              {t("copilot.confidence", { value: resp.confidence })}
            </span>
            {resp.gate && (
              <span className={"badge " + (resp.gate.planAllowed ? "ok" : "err")}>
                {resp.gate.planAllowed ? t("copilot.planAllowed") : t("copilot.blocked")}
              </span>
            )}
          </div>

          {resp.gate && (
            <div className="card copilot-gate">
              <h3 style={{ marginTop: 0, fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--rnd-muted)" }}>
                {t("copilot.gateChain")}
              </h3>
              {resp.gate.checks.map((c) => (
                <div key={c.name} className="copilot-check">
                  <span className={c.passed ? "copilot-pass" : "copilot-fail"}>
                    {c.passed ? t("copilot.pass") : t("copilot.fail")}
                  </span>
                  <code>{c.name}</code>
                  <span className="muted">— {c.detail}</span>
                </div>
              ))}
            </div>
          )}

          {resp.sections.map((s) => (
            <article key={s.heading} className="card copilot-section">
              <h3>{s.heading}</h3>
              <pre>{s.body}</pre>
            </article>
          ))}

          {resp.assumptions.length > 0 && (
            <div className="card copilot-assumptions">
              <h3 style={{ marginTop: 0 }}>{t("copilot.assumptions")}</h3>
              <ul>
                {resp.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <div className="card" style={{ marginTop: "1rem" }}>
        <h3 style={{ marginTop: 0 }}>{t("copilot.kbTitle", { n: KNOWLEDGE_BASE.length })}</h3>
        <ul className="assumption-list">
          {KNOWLEDGE_BASE.map((k) => (
            <li key={k.id}>
              <code>{k.id}</code> — {k.topic} ({k.level}){" "}
              <span className="muted">· {t("copilot.provenance", { value: k.provenance })}</span>
              <span className="muted" style={{ fontSize: "0.8rem" }}>
                <br />
                {k.summary}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

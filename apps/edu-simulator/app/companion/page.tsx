"use client";

/**
 * AI Companion Studio — the mentor / analyst / reviewer / progress console
 * for the EDU Simulator. Fully browser-local: profile storage in
 * localStorage, voice via the browser's own speech engine. Nothing here
 * executes workflows or deploys anything; it explains, critiques and
 * measures — the platform engines do the heavy lifting underneath.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  createSpeaker,
  emptyProfile,
  levelReadiness,
  overallReadiness,
  parseProfileCsv,
  profileToCsv,
  recordAttempt,
  recommendNextLevel,
  runCompanion,
  runRoute,
  LEARNING_LEVELS,
  type AgentAnswer,
  type AbilityProfile,
  type CompanionAgentId,
} from "@robotics/ai-companion";
import type { LearningLevel } from "@robotics/shared-types";
import { useI18n } from "@robotics/i18n/client";
import {
  loadProfile,
  saveProfile,
  loadVoice,
  saveVoice,
} from "../../components/CompanionWidget";

type AgentChoice = CompanionAgentId | "auto";
const AGENT_CHOICES: AgentChoice[] = ["auto", "mentor", "analyst", "reviewer", "progress"];

export default function CompanionStudio() {
  const { t, locale } = useI18n();
  const [level, setLevel] = useState<LearningLevel>("L3");
  const [hintDepth, setHintDepth] = useState<1 | 2 | 3>(1);
  const [profile, setProfile] = useState<AbilityProfile>(emptyProfile());
  const [voiceOn, setVoiceOn] = useState(false);
  const [answers, setAnswers] = useState<AgentAnswer[]>([]);
  const [routeNote, setRouteNote] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [choice, setChoice] = useState<AgentChoice>("auto");
  const speakerRef = useRef<ReturnType<typeof createSpeaker> | null>(null);

  useEffect(() => {
    setProfile(loadProfile());
    setVoiceOn(loadVoice());
  }, []);

  useEffect(() => {
    speakerRef.current?.cancel();
    speakerRef.current = createSpeaker({ locale });
    return () => speakerRef.current?.cancel();
  }, [locale]);

  useEffect(() => {
    if (!voiceOn) speakerRef.current?.cancel();
    saveVoice(voiceOn);
  }, [voiceOn]);

  const lesson = useMemo(() => {
    const name = t(`level.${level}.name`);
    const desc = t(`level.${level}.desc`);
    const focus = t(`level.${level}.focus`);
    const outcomeKeys = ["o1", "o2", "o3"];
    // t() falls back to the key itself when missing — treat that as absent.
    const outcomes = outcomeKeys
      .map((k) => t(`level.${level}.${k}`))
      .filter((o) => !/^level\./.test(o));
    return {
      level,
      name,
      desc,
      focus: focus || name,
      goal: focus || name,
      outcomes: outcomes.length ? outcomes : desc ? [desc] : [],
    };
  }, [level, locale, t]);

  function speak(text: string) {
    if (!voiceOn || !speakerRef.current?.capable) return;
    speakerRef.current.speak(text, { locale });
  }

  function explainLesson() {
    const answer = runCompanion("mentor", `Explain ${lesson.name}`, {
      locale,
      lesson,
      hintDepth,
    });
    setAnswers([answer]);
    setRouteNote(null);
    speak(`${answer.headline}. ${answer.sections[0]?.body ?? ""}`);
  }

  function recordAttemptFor(lvl: LearningLevel, passed: boolean) {
    const next = recordAttempt(profile, lvl, passed, new Date().toISOString());
    setProfile(next);
    saveProfile(next);
  }

  function ask() {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (choice === "auto") {
      const { answers: routeAnswers, route } = runRoute(trimmed, { locale, progress: profile, lesson, hintDepth });
      setAnswers(routeAnswers);
      setRouteNote(t("companion.routed", { agents: route.agents.join(", ") }));
      const first = routeAnswers[0];
      if (first) speak(`${first.headline}. ${first.sections[0]?.body ?? ""}`);
    } else {
      const answer = runCompanion(choice, trimmed, { locale, progress: profile, lesson, hintDepth });
      setAnswers([answer]);
      setRouteNote(null);
      speak(`${answer.headline}. ${answer.sections[0]?.body ?? ""}`);
    }
    setInput("");
  }

  function exportCsv() {
    const csv = profileToCsv(profile);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ability-profile.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importCsv(file: File) {
    file.text().then((text) => {
      const parsed = parseProfileCsv(text);
      setProfile(parsed);
      saveProfile(parsed);
    });
  }

  function resetProgress() {
    const empty = emptyProfile();
    setProfile(empty);
    saveProfile(empty);
  }

  const overall = overallReadiness(profile);
  const recommended = recommendNextLevel(profile);

  return (
    <>
      <h1>{t("companion.studioTitle")}</h1>
      <p className="lead">{t("companion.studioLead")}</p>

      <div className="comp-journey" aria-hidden>
        <span>{t("companion.agent.mentor")}</span>
        <span>→</span>
        <span>{t("companion.agent.analyst")}</span>
        <span>→</span>
        <span>{t("companion.agent.reviewer")}</span>
        <span>→</span>
        <span>{t("companion.agent.progress")}</span>
      </div>

      <div className="grid" style={{ marginTop: "0.5rem" }}>
        {/* Lesson mentor */}
        <div className="card" style={{ gridColumn: "span 1" }}>
          <h3 style={{ marginTop: 0 }}>{t("companion.lesson")}</h3>
          <p className="muted">{t("companion.lessonNote")}</p>
          <label style={{ display: "block", marginBottom: "0.5rem" }}>
            {t("companion.levels")}
            <select value={level} onChange={(e) => setLevel(e.target.value as LearningLevel)}>
              {LEARNING_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l} — {t(`level.${l}.name`)}
                </option>
              ))}
            </select>
          </label>
          <div className="comp-lesson">
            <strong>{lesson.name}</strong>
            <p className="muted">{lesson.desc}</p>
            <div className="comp-lesson-block">
              <div className="muted">{t("companion.focus")}</div>
              <p>{lesson.focus}</p>
            </div>
            <div className="comp-lesson-block">
              <div className="muted">{t("companion.outcomes")}</div>
              <ul>
                {lesson.outcomes.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </div>
          </div>
          <div style={{ marginTop: "0.5rem" }}>
            <div className="muted" style={{ fontSize: "0.8rem" }}>
              {t("companion.hintDepth")}
            </div>
            <div className="comp-chips">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={hintDepth === n}
                  onClick={() => setHintDepth(n as 1 | 2 | 3)}
                  className={"comp-chip" + (hintDepth === n ? " active" : "")}
                >
                  {t("companion.hint", { n })}
                </button>
              ))}
            </div>
            <button type="button" onClick={explainLesson} style={{ marginTop: "0.5rem" }}>
              {t("companion.explain")}
            </button>
          </div>
        </div>

        {/* Progress */}
        <div className="card" style={{ gridColumn: "span 2" }}>
          <h3 style={{ marginTop: 0 }}>{t("companion.progress")}</h3>
          <p className="muted">{t("companion.progressNote")}</p>
          <div className="comp-overall">
            <span>{t("companion.overall")}</span>
            <div className="comp-bar">
              <div className="comp-bar-fill" style={{ width: `${overall}%` }} />
            </div>
            <strong>{overall}%</strong>
          </div>
          <div className="comp-overall" style={{ marginTop: "0.4rem" }}>
            <span>{t("companion.nextLevel")}</span>
            <strong>{recommended ?? "—"}</strong>
          </div>
          <div className="comp-levels">
            {LEARNING_LEVELS.map((l) => {
              const r = levelReadiness(profile, l);
              return (
                <div key={l} className="comp-level-row">
                  <span className="badge">{l}</span>
                  <span className="comp-level-name">{t(`level.${l}.name`)}</span>
                  <span className="comp-level-score">{r.attempts > 0 ? `${r.score}%` : "—"}</span>
                  <span className="comp-level-label">{r.label}</span>
                </div>
              );
            })}
          </div>
          <div className="comp-chips" style={{ marginTop: "0.4rem" }}>
            <button type="button" onClick={() => recordAttemptFor(level, true)}>
              {t("companion.pass")}
            </button>
            <button type="button" onClick={() => recordAttemptFor(level, false)}>
              {t("companion.fail")}
            </button>
            <span className="muted" style={{ fontSize: "0.78rem", alignSelf: "center" }}>
              {t("companion.attempt")}: <strong>{level}</strong>
            </span>
          </div>
          <div className="comp-chips" style={{ marginTop: "0.4rem" }}>
            <button type="button" onClick={exportCsv}>{t("companion.exportCsv")}</button>
            <label className="comp-file">
              {t("companion.importCsv")}
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importCsv(f);
                  e.target.value = "";
                }}
              />
            </label>
            <button type="button" onClick={resetProgress}>{t("companion.reset")}</button>
          </div>
        </div>
      </div>

      {/* Q&A console */}
      <div className="card" style={{ marginTop: "1rem" }}>
        <h3 style={{ marginTop: 0 }}>{t("companion.title")}</h3>
        <div className="comp-chips">
          {AGENT_CHOICES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={choice === c}
              onClick={() => setChoice(c)}
              className={"comp-chip" + (choice === c ? " active" : "")}
            >
              {t(`companion.agent.${c}`)}
            </button>
          ))}
        </div>
        <div className="comp-input" style={{ marginTop: "0.5rem" }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") ask();
            }}
            placeholder={t("companion.placeholder")}
          />
          <button type="button" onClick={ask}>{t("companion.send")}</button>
        </div>
        <div className="comp-route" style={{ marginTop: "0.5rem", minHeight: "1.1rem" }}>
          {routeNote}
        </div>
        {answers.map((a, i) => (
          <div key={`${a.agent}-${i}`} className="comp-answer" style={{ marginTop: "0.5rem" }}>
            <div className="comp-answer-head">
              <strong>{t(`companion.agent.${a.agent}`)}</strong>
              <span className="comp-muted">{a.headline}</span>
            </div>
            {a.sections.map((s, j) => (
              <div key={j} className="comp-section">
                <div className="comp-section-h">{s.heading}</div>
                <div className="comp-section-b">
                  <p>{s.body}</p>
                  {s.items && s.items.length > 0 && (
                    <ul>
                      {s.items.map((it, k) => (
                        <li key={k}>{it}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            <div className="comp-meta">
              <span>{t("companion.engine", { value: a.engineUsed })}</span>
              <span>{t("companion.provenance", { value: a.provenance })}</span>
              <span>{t("companion.confidence", { value: a.confidence })}</span>
            </div>
            {a.nextPrompt && <div className="comp-next">{t("companion.next", { next: a.nextPrompt })}</div>}
          </div>
        ))}
      </div>

      <div className="comp-studio-footer">
        <button
          type="button"
          aria-pressed={voiceOn}
          onClick={() => setVoiceOn((v) => !v)}
          className="comp-voice"
        >
          {voiceOn ? t("companion.voiceOn") : t("companion.voiceOff")}
        </button>
        <span className="muted">{t("companion.studioNote")}</span>
      </div>
    </>
  );
}

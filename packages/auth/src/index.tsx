"use client";

/**
 * @robotics/auth — Supabase browser client, session helpers and UI.
 *
 * The Supabase URL and anon/publishable key are public client identifiers;
 * security comes from Row Level Security. If auth env is not configured the
 * client is null and UI renders an explicit "not configured" state — a
 * session is never faked.
 */

import { useCallback, useEffect, useState } from "react";
import {
  createClient,
  type SupabaseClient,
  type Session,
  type User,
} from "@supabase/supabase-js";

export type { Session, User };

let client: SupabaseClient | null = null;
let resolved = false;

export function getSupabase(): SupabaseClient | null {
  if (resolved) return client;
  resolved = true;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    client = createClient(url, key);
  }
  return client;
}

/** Tests only: re-read env. */
export function resetSupabaseForTests(): void {
  client = null;
  resolved = false;
}

export function isAuthConfigured(): boolean {
  return getSupabase() !== null;
}

export interface AuthResult {
  ok: boolean;
  error: string | null;
  needsConfirmation?: boolean;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Authentication is not configured on this deployment." };
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, error: null };
}

export async function signUpWithEmail(email: string, password: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Authentication is not configured on this deployment." };
  // Confirmation links must return to this deployment's callback page.
  const redirectBase =
    typeof window !== "undefined"
      ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/auth/callback`
      : undefined;
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    ...(redirectBase ? { options: { emailRedirectTo: redirectBase } } : {}),
  });
  if (error) return { ok: false, error: error.message };
  if (!data.session) return { ok: true, error: null, needsConfirmation: true };
  return { ok: true, error: null };
}

export async function signOut(): Promise<void> {
  const sb = getSupabase();
  if (sb) await sb.auth.signOut();
}

export async function getSession(): Promise<Session | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session;
}

export function onAuthStateChange(cb: (session: Session | null) => void): () => void {
  const sb = getSupabase();
  if (!sb) return () => undefined;
  const { data } = sb.auth.onAuthStateChange((_event, session) => cb(session));
  return () => data.subscription.unsubscribe();
}

/** Local validation only — nothing leaves the browser. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPassword(password: string): boolean {
  return password.length >= 6; // mirrors Supabase default minimum
}

// ---------------------------------------------------------------------------
// React UI
// ---------------------------------------------------------------------------

const inputStyle: React.CSSProperties = {
  padding: "0.55rem 0.75rem",
  border: "1px solid #cbd5e1",
  borderRadius: "8px",
  fontSize: "0.95rem",
  width: "100%",
};

const buttonStyle: React.CSSProperties = {
  padding: "0.6rem 1.2rem",
  borderRadius: "8px",
  border: "none",
  fontWeight: 600,
  fontSize: "0.92rem",
  cursor: "pointer",
  background: "#2563eb",
  color: "#fff",
};

/** Overridable UI strings so both products can render auth in en/id. */
export interface AuthLabels {
  signIn: string;
  signOut: string;
  signUp: string;
  createAccount: string;
  emailPlaceholder: string;
  passwordPlaceholder: string;
  needAccount: string;
  haveAccount: string;
  pleaseWait: string;
  invalidEmail: string;
  passwordTooShort: string;
  authFailed: string;
  accountCreatedConfirm: string;
  accountCreatedSignedIn: string;
  signedIn: string;
  notConfiguredTitle: string;
  notConfiguredHint: string;
  headerNotConfigured: string;
}

export const DEFAULT_AUTH_LABELS: AuthLabels = {
  signIn: "Sign in",
  signOut: "Sign out",
  signUp: "Sign up",
  createAccount: "Create account",
  emailPlaceholder: "Email",
  passwordPlaceholder: "Password (min 6 characters)",
  needAccount: "Need an account? Sign up",
  haveAccount: "Have an account? Sign in",
  pleaseWait: "Please wait…",
  invalidEmail: "Enter a valid email address.",
  passwordTooShort: "Password must be at least 6 characters.",
  authFailed: "Authentication failed.",
  accountCreatedConfirm: "Account created. Check your email to confirm, then sign in.",
  accountCreatedSignedIn: "Account created and signed in.",
  signedIn: "Signed in.",
  notConfiguredTitle: "Authentication is not configured.",
  notConfiguredHint: "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY at build time.",
  headerNotConfigured: "auth not configured",
};

function withLabels(labels?: Partial<AuthLabels>): AuthLabels {
  return { ...DEFAULT_AUTH_LABELS, ...labels };
}

/** Header widget: sign-in link, or signed-in identity with sign-out. */
export function HeaderAuth({
  accent = "#ffffff",
  labels,
}: {
  accent?: string;
  labels?: Partial<AuthLabels>;
}) {
  const L = withLabels(labels);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isAuthConfigured()) {
      setReady(true);
      return;
    }
    let cancelled = false;
    getSession().then((s) => {
      if (!cancelled) {
        setSession(s);
        setReady(true);
      }
    });
    const off = onAuthStateChange(setSession);
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  if (!ready) return null;
  if (!isAuthConfigured()) {
    return (
      <span style={{ fontSize: "0.78rem", opacity: 0.75, color: accent }}>
        {L.headerNotConfigured}
      </span>
    );
  }
  if (!session?.user) {
    const authHref = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/auth/`;
    return (
      <a
        href={authHref}
        style={{
          color: accent,
          fontSize: "0.85rem",
          border: `1px solid ${accent}`,
          borderRadius: "999px",
          padding: "0.25rem 0.8rem",
          textDecoration: "none",
          opacity: 0.95,
        }}
      >
        {L.signIn}
      </a>
    );
  }
  return (
    <span style={{ display: "inline-flex", gap: "0.6rem", alignItems: "center", color: accent, fontSize: "0.82rem" }}>
      <span title={session.user.email ?? undefined}>
        {session.user.email ?? L.signedIn}
      </span>
      <button
        onClick={() => {
          void signOut().then(() => setSession(null));
        }}
        style={{
          ...buttonStyle,
          background: "transparent",
          color: accent,
          border: `1px solid ${accent}`,
          padding: "0.18rem 0.7rem",
          fontSize: "0.78rem",
        }}
      >
        {L.signOut}
      </button>
    </span>
  );
}

/** Sign-in / sign-up form used at /auth in both products. */
export function AuthPanel({
  accent = "#2563eb",
  labels,
}: {
  accent?: string;
  labels?: Partial<AuthLabels>;
}) {
  const L = withLabels(labels);
  const [mode, setMode] = useState<"sign_in" | "sign_up">("sign_in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(async () => {
    setError(null);
    setMessage(null);
    if (!isValidEmail(email)) {
      setError(L.invalidEmail);
      return;
    }
    if (!isValidPassword(password)) {
      setError(L.passwordTooShort);
      return;
    }
    setBusy(true);
    try {
      const result =
        mode === "sign_in"
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(email, password);
      if (!result.ok) {
        setError(result.error ?? L.authFailed);
      } else if (result.needsConfirmation) {
        setMessage(L.accountCreatedConfirm);
      } else if (mode === "sign_up") {
        setMessage(L.accountCreatedSignedIn);
      } else {
        setMessage(L.signedIn);
      }
    } finally {
      setBusy(false);
    }
  }, [email, password, mode]);

  if (!isAuthConfigured()) {
    return (
      <div style={{ padding: "1.25rem", border: "1px solid #cbd5e1", borderRadius: "12px" }}>
        <strong>{L.notConfiguredTitle}</strong>
        <p style={{ fontSize: "0.875rem", color: "#64748b", marginBottom: 0 }}>
          {L.notConfiguredHint}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
        maxWidth: "380px",
        padding: "1.5rem",
        border: "1px solid #cbd5e1",
        borderRadius: "12px",
        background: "#fff",
      }}
    >
      <h2 style={{ margin: 0, fontSize: "1.15rem" }}>
        {mode === "sign_in" ? L.signIn : L.createAccount}
      </h2>
      <input
        style={inputStyle}
        type="email"
        placeholder={L.emailPlaceholder}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
      />
      <input
        style={inputStyle}
        type="password"
        placeholder={L.passwordPlaceholder}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete={mode === "sign_in" ? "current-password" : "new-password"}
      />
      {error && (
        <div style={{ color: "#b91c1c", fontSize: "0.85rem" }} role="alert">
          {error}
        </div>
      )}
      {message && (
        <div style={{ color: "#15803d", fontSize: "0.85rem" }} role="status">
          {message}
        </div>
      )}
      <button type="submit" style={{ ...buttonStyle, background: accent }} disabled={busy}>
        {busy ? L.pleaseWait : mode === "sign_in" ? L.signIn : L.signUp}
      </button>
      <button
        type="button"
        onClick={() => setMode(mode === "sign_in" ? "sign_up" : "sign_in")}
        style={{
          ...buttonStyle,
          background: "transparent",
          color: accent,
          border: `1px solid ${accent}`,
        }}
      >
        {mode === "sign_in" ? L.needAccount : L.haveAccount}
      </button>
    </form>
  );
}

/** Handles Supabase PKCE confirmation links: {base}/auth/callback?code=… */
export function AuthCallback({
  redirectTo = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`,
}: {
  redirectTo?: string;
}) {
  const [status, setStatus] = useState("Completing sign-in…");

  useEffect(() => {
    const sb = getSupabase();
    const code = new URLSearchParams(window.location.search).get("code");
    if (!sb || !code) {
      setStatus("No authorization code found — redirecting…");
      window.setTimeout(() => (window.location.href = redirectTo), 800);
      return;
    }
    sb.auth
      .exchangeCodeForSession(code)
      .then(({ error }) => {
        setStatus(error ? `Confirmation failed: ${error.message}` : "Confirmed! Redirecting…");
        window.setTimeout(() => (window.location.href = redirectTo), 800);
      })
      .catch((e: unknown) => {
        setStatus(`Confirmation failed: ${e instanceof Error ? e.message : String(e)}`);
      });
  }, [redirectTo]);

  return <p style={{ padding: "2rem", fontFamily: "system-ui" }}>{status}</p>;
}

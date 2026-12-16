"use client";

import Link from "next/link";
import { HeaderAuth } from "@robotics/auth";
import { LOCALES, LOCALE_LABELS, useI18n } from "@robotics/i18n/client";

const NAV = [
  { href: "/", key: "nav.workspace" },
  { href: "/compatibility", key: "nav.compatibility" },
  { href: "/assembly", key: "nav.assembly" },
  { href: "/assembly/studio", key: "nav.studio" },
  { href: "/simulation", key: "nav.simulation" },
  { href: "/copilot", key: "nav.copilot" },
] as const;

export function LocaleSwitcher({ accent = "#ffffff" }: { accent?: string }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <span
      role="group"
      aria-label={t("lang.switch")}
      style={{ display: "inline-flex", gap: "0.25rem" }}
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          title={LOCALE_LABELS[l]}
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            fontFamily: "monospace",
            padding: "0.15rem 0.45rem",
            borderRadius: "6px",
            cursor: "pointer",
            border: `1px solid ${accent}`,
            background: locale === l ? accent : "transparent",
            color: locale === l ? "#0f172a" : accent,
          }}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </span>
  );
}

export function SiteHeader() {
  const { t } = useI18n();
  return (
    <header className="rnd-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden>
          ⬢
        </span>
        <div>
          <strong>Robotics Advanced R&amp;D Lab</strong>
          <div className="brand-sub">{t("brand.sub")}</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
        <nav>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}>
              {t(n.key)}
            </Link>
          ))}
        </nav>
        <LocaleSwitcher accent="#ffffff" />
        <HeaderAuth
          accent="#e2e8f0"
          labels={{
            signIn: t("auth.signIn"),
            signOut: t("auth.signOut"),
            signUp: t("auth.signUp"),
            createAccount: t("auth.createAccount"),
            emailPlaceholder: t("auth.emailPlaceholder"),
            passwordPlaceholder: t("auth.passwordPlaceholder"),
            needAccount: t("auth.needAccount"),
            haveAccount: t("auth.haveAccount"),
            pleaseWait: t("auth.pleaseWait"),
            invalidEmail: t("auth.invalidEmail"),
            passwordTooShort: t("auth.passwordTooShort"),
            authFailed: t("auth.authFailed"),
            accountCreatedConfirm: t("auth.accountCreatedConfirm"),
            accountCreatedSignedIn: t("auth.accountCreatedSignedIn"),
            signedIn: t("auth.signedIn"),
            notConfiguredTitle: t("auth.notConfiguredTitle"),
            notConfiguredHint: t("auth.notConfiguredHint"),
            headerNotConfigured: t("auth.headerNotConfigured"),
          }}
        />
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="rnd-footer">{t("footer")}</footer>
  );
}

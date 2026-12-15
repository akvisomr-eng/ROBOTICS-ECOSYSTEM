"use client";

import { AuthPanel } from "@robotics/auth";
import Link from "next/link";
import { useI18n } from "@robotics/i18n/client";

const AUTH_LABEL_KEYS = [
  "signIn", "signOut", "signUp", "createAccount", "emailPlaceholder",
  "passwordPlaceholder", "needAccount", "haveAccount", "pleaseWait",
  "invalidEmail", "passwordTooShort", "authFailed", "accountCreatedConfirm",
  "accountCreatedSignedIn", "signedIn", "notConfiguredTitle",
  "notConfiguredHint", "headerNotConfigured",
] as const;

export default function AuthPage() {
  const { t } = useI18n();
  const labels: Record<(typeof AUTH_LABEL_KEYS)[number], string> = {} as never;
  for (const k of AUTH_LABEL_KEYS) labels[k] = t(`auth.${k}`);

  return (
    <>
      <h1>{t("auth.title")}</h1>
      <p className="lead">{t("auth.lead")}</p>
      <AuthPanel accent="#2563eb" labels={labels} />
      <p style={{ marginTop: "1.25rem", fontSize: "0.875rem" }}>
        <Link href="/">{t("auth.back")}</Link>
      </p>
    </>
  );
}

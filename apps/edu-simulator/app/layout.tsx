import type { Metadata } from "next";
import { I18nProvider } from "@robotics/i18n/client";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import CompanionWidget from "../components/CompanionWidget";
import { dict } from "./i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "Robotics EDU Simulator",
  description:
    "Robotics education platform — curriculum L0–L8, virtual labs, projects and assessment.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <I18nProvider dicts={dict}>
          <SiteHeader />
          <main className="edu-main">{children}</main>
          <SiteFooter />
          <CompanionWidget linkHref="/companion" />
        </I18nProvider>
      </body>
    </html>
  );
}

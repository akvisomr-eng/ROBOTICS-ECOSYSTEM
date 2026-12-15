import type { Metadata } from "next";
import { I18nProvider } from "@robotics/i18n/client";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import CompanionWidget from "../components/CompanionWidget";
import { dict } from "./i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "Robotics Advanced R&D Lab",
  description:
    "Professional robotics engineering: assemblies, compatibility, simulation, benchmarks and research workflows.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <I18nProvider dicts={dict}>
          <SiteHeader />
          <main className="rnd-main">{children}</main>
          <SiteFooter />
          <CompanionWidget />
        </I18nProvider>
      </body>
    </html>
  );
}

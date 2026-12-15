import { describe, it, expect } from "vitest";
import {
  LOCALES,
  LOCALE_LABELS,
  defineDict,
  translate,
  resolveLocale,
  type I18nDicts,
} from "@robotics/i18n";

// Complete pair — defineDict enforces id has every en key (compile-time).
const dicts = defineDict({
  en: {
    "nav.home": "Dashboard",
    "home.lead": "Hello {name}, you have {count} parts",
    onlyEnglish: "fallback works",
  },
  id: {
    "nav.home": "Dasbor",
    "home.lead": "Halo {name}, kamu punya {count} komponen",
    onlyEnglish: "terjemahan tersedia",
  },
});

// Runtime-fallback fixture: a consumer that ships an incomplete id dict
// (possible from plain JS) must fall back to English, not crash.
const partial: I18nDicts = {
  en: { onlyEnglish: "fallback works" },
  id: {},
};

describe("locale registry", () => {
  it("ships exactly en and id", () => {
    expect([...LOCALES]).toEqual(["en", "id"]);
    expect(LOCALE_LABELS.id).toBe("Bahasa Indonesia");
  });
});

describe("translate", () => {
  it("returns the requested locale", () => {
    expect(translate(dicts, "id", "nav.home")).toBe("Dasbor");
    expect(translate(dicts, "en", "nav.home")).toBe("Dashboard");
  });

  it("falls back to English for missing id keys", () => {
    expect(translate(partial, "id", "onlyEnglish")).toBe("fallback works");
  });

  it("returns the key itself when unknown everywhere", () => {
    expect(translate(dicts, "id", "nope.missing")).toBe("nope.missing");
  });

  it("interpolates {vars}", () => {
    expect(translate(dicts, "id", "home.lead", { name: "Ayu", count: 97 })).toBe(
      "Halo Ayu, kamu punya 97 komponen",
    );
    // missing var stays as-is rather than printing undefined
    expect(translate(dicts, "en", "home.lead", { name: "Sam" })).toBe(
      "Hello Sam, you have {count} parts",
    );
  });
});

describe("resolveLocale", () => {
  it("maps BCP-47 tags", () => {
    expect(resolveLocale("id")).toBe("id");
    expect(resolveLocale("id-ID")).toBe("id");
    expect(resolveLocale("en-US")).toBe("en");
    expect(resolveLocale("fr-FR")).toBeNull();
    expect(resolveLocale(undefined)).toBeNull();
  });
});

describe("defineDict completeness", () => {
  it("keeps en and id key sets identical", () => {
    expect(Object.keys(dicts.id).sort()).toEqual(Object.keys(dicts.en).sort());
  });
});

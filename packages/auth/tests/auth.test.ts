import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  getSupabase,
  resetSupabaseForTests,
  isAuthConfigured,
  isValidEmail,
  isValidPassword,
  signInWithEmail,
  signUpWithEmail,
  getSession,
} from "@robotics/auth";

const OLD_ENV = { ...process.env };

beforeEach(() => {
  resetSupabaseForTests();
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

afterEach(() => {
  process.env = { ...OLD_ENV };
  resetSupabaseForTests();
});

describe("auth configuration", () => {
  it("is not configured when env is missing", () => {
    expect(getSupabase()).toBeNull();
    expect(isAuthConfigured()).toBe(false);
  });

  it("creates a client when env is present", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";
    resetSupabaseForTests();
    expect(getSupabase()).not.toBeNull();
    expect(isAuthConfigured()).toBe(true);
    // singleton
    expect(getSupabase()).toBe(getSupabase());
  });

  it("never fabricates a session when unconfigured", async () => {
    expect(await getSession()).toBeNull();
    const r = await signInWithEmail("a@b.co", "secret1");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/not configured/i);
    const s = await signUpWithEmail("a@b.co", "secret1");
    expect(s.ok).toBe(false);
  });
});

describe("input validation", () => {
  it("validates email shape", () => {
    expect(isValidEmail("user@example.com")).toBe(true);
    expect(isValidEmail("user@example")).toBe(false);
    expect(isValidEmail("not an email")).toBe(false);
    expect(isValidEmail("  spaced@mail.io ")).toBe(true);
  });

  it("requires min 6 char password (Supabase default)", () => {
    expect(isValidPassword("12345")).toBe(false);
    expect(isValidPassword("123456")).toBe(true);
  });
});

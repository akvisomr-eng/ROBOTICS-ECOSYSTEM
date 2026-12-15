import { describe, it, expect } from "vitest";
import { resolveSitePath, candidatePaths, createHandler } from "./index";

describe("candidatePaths / resolveSitePath", () => {
  it("maps mount root to portal index", () => {
    expect(resolveSitePath("/site")).toBe("/index.html");
    expect(resolveSitePath("/site/")).toBe("/index.html");
  });

  it("maps directory URLs to index.html", () => {
    expect(resolveSitePath("/site/edu/")).toBe("/edu/index.html");
    expect(resolveSitePath("/site/lab/")).toBe("/lab/index.html");
    expect(resolveSitePath("/site/edu/parts")).toBe("/edu/parts/index.html");
    expect(resolveSitePath("/site/edu/parts/")).toBe("/edu/parts/index.html");
  });

  it("passes file paths through", () => {
    expect(resolveSitePath("/site/edu/_next/static/chunk.js")).toBe(
      "/edu/_next/static/chunk.js",
    );
    expect(resolveSitePath("/site/lab/auth/callback")).toBe("/lab/auth/callback/index.html");
  });

  it("prefers .txt payloads for RSC requests", () => {
    expect(candidatePaths("/site/edu/parts/", true)).toEqual([
      "/edu/parts/index.txt",
      "/edu/parts/index.html",
    ]);
  });

  it("falls back from bare page.txt to trailingSlash index.txt", () => {
    expect(candidatePaths("/site/edu/parts.txt")).toEqual([
      "/edu/parts.txt",
      "/edu/parts/index.txt",
    ]);
  });

  it("rejects URLs outside the mount", () => {
    expect(candidatePaths("/functions/v1/other")).toBeNull();
    expect(candidatePaths("/")).toBeNull();
    expect(candidatePaths("/edu/")).toBeNull();
  });

  it("survives malformed percent-encoding", () => {
    expect(resolveSitePath("/site/edu/%zz")).toBe("/edu/%zz/index.html");
  });
});

describe("createHandler", () => {
  const okFetch = (body: string) =>
    (async () =>
      new Response(body, { status: 200, headers: { "content-type": "text/html" } })) as typeof fetch;

  it("serves the portal index at the mount root", async () => {
    const handler = createHandler(okFetch("<html>portal</html>"));
    const res = await handler(new Request("https://x.supabase.co/functions/v1/site/"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await res.text()).toContain("portal");
  });

  it("sets nosniff and cache headers", async () => {
    const handler = createHandler(okFetch("chunk"));
    const res = await handler(
      new Request("https://x.supabase.co/functions/v1/site/edu/_next/static/x/y.js"),
    );
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(res.headers.get("cache-control")).toContain("immutable");
  });

  it("serves RSC .txt payloads as text/x-component", async () => {
    const handler = createHandler(okFetch("rsc"));
    const res = await handler(new Request("https://x.supabase.co/functions/v1/site/edu/parts/index.txt"));
    expect(res.headers.get("content-type")).toBe("text/x-component; charset=utf-8");
  });

  it("serves index.txt for RSC header requests on directory URLs", async () => {
    const seen: string[] = [];
    const spy = (async (input: RequestInfo | URL) => {
      seen.push(String(input));
      return new Response("payload", { status: 200 });
    }) as typeof fetch;
    const handler = createHandler(spy);
    const res = await handler(
      new Request("https://x.supabase.co/functions/v1/site/edu/parts/", {
        headers: { RSC: "1" },
      }),
    );
    expect(res.status).toBe(200);
    expect(seen[0]).toContain("/edu/parts/index.txt");
  });

  it("falls back to page/index.txt when bare page.txt is missing", async () => {
    const flaky = (async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/edu/parts.txt")) return new Response("x", { status: 404 });
      return new Response("txt-index", { status: 200 });
    }) as typeof fetch;
    const handler = createHandler(flaky);
    const res = await handler(new Request("https://x.supabase.co/functions/v1/site/edu/parts.txt"));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("txt-index");
  });

  it("caches repeated requests within TTL", async () => {
    let calls = 0;
    const countingFetch = (async () => {
      calls += 1;
      return new Response("data", { status: 200 });
    }) as typeof fetch;
    const handler = createHandler(countingFetch);
    const url = "https://x.supabase.co/functions/v1/site/edu/";
    await handler(new Request(url));
    await handler(new Request(url));
    expect(calls).toBe(1);
  });

  it("falls back to the second source when the first fails", async () => {
    let attempt = 0;
    const flaky = (async () => {
      attempt += 1;
      if (attempt === 1) return new Response("nope", { status: 500 });
      return new Response("from-cdn", { status: 200 });
    }) as typeof fetch;
    const handler = createHandler(flaky);
    const res = await handler(new Request("https://x.supabase.co/functions/v1/site/lab/"));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("from-cdn");
  });

  it("serves the product 404 page for missing pages inside a product", async () => {
    const fetch404 = (async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/404.html")) return new Response("<html>edu 404</html>", { status: 200 });
      return new Response("x", { status: 404 });
    }) as typeof fetch;
    const handler = createHandler(fetch404);
    const res = await handler(new Request("https://x.supabase.co/functions/v1/site/edu/nope/"));
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("edu 404");
  });

  it("returns the generic 404 page when all sources fail", async () => {
    const failing = (async () => new Response("x", { status: 404 })) as typeof fetch;
    const handler = createHandler(failing);
    const res = await handler(new Request("https://x.supabase.co/functions/v1/site/missing/"));
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("Page not found");
  });

  it("404s URLs outside the mount", async () => {
    const handler = createHandler(okFetch("x"));
    const res = await handler(new Request("https://x.supabase.co/functions/v1/site-elsewhere/"));
    expect(res.status).toBe(404);
  });
});

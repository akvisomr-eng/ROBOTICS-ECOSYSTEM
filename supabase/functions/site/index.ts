/**
 * ROBOTICS ECOSYSTEM — static site edge function.
 *
 * Serves the built site (deploy/site/) from this public GitHub repository:
 * raw.githubusercontent.com first, jsDelivr as fallback — with correct MIME
 * types and caching. Pure logic is exported for unit tests; Deno wiring is
 * guarded so Node test runners can import this file.
 *
 * Mount: /functions/v1/site/**  →  req.url path starts with "/site".
 */

declare const Deno: {
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const REPO = "akvisomr-eng/ROBOTICS-ECOSYSTEM";
const MOUNT = "/site";

const SOURCES = [
  `https://raw.githubusercontent.com/${REPO}/main/deploy/site`,
  `https://cdn.jsdelivr.net/gh/${REPO}@main/deploy/site`,
];

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/x-component; charset=utf-8", // Next.js RSC payloads
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

function safeDecode(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

/**
 * Candidate file paths (in priority order) for a request pathname, or null
 * when the URL is outside the mount.
 *
 * Handles: mount root → portal index; directory URLs → index.html;
 * RSC header requests prefer .txt payloads; bare `page.txt` requests fall
 * back to `page/index.txt` (trailingSlash export layout).
 */
export function candidatePaths(pathname: string, isRsc = false): string[] | null {
  const p = safeDecode(pathname);
  if (p === MOUNT || p === `${MOUNT}/`) return ["/index.html"];
  if (!p.startsWith(`${MOUNT}/`)) return null;

  const rel = p.slice(MOUNT.length); // "/edu/parts/"

  if (rel.endsWith(".txt")) {
    // "/edu/parts.txt" → also try the trailingSlash layout "/edu/parts/index.txt"
    const base = rel.slice(0, -4);
    if (!base.endsWith("/index") && !base.includes("/")) {
      return [rel, `${base}/index.txt`];
    }
    if (!base.endsWith("/index")) return [rel, `${base}/index.txt`];
    return [rel];
  }

  if (rel.endsWith("/")) {
    const dir = rel.slice(0, -1); // "/edu/parts"
    return isRsc ? [`${dir}/index.txt`, `${dir}/index.html`] : [`${dir}/index.html`];
  }

  if (!rel.includes(".")) {
    // extensionless → directory index
    return isRsc ? [`${rel}/index.txt`, `${rel}/index.html`] : [`${rel}/index.html`];
  }

  if (rel.endsWith(".html") && isRsc) {
    return [rel.replace(/\.html$/, ".txt"), rel];
  }

  return [rel];
}

/** Back-compat helper: first candidate for a pathname (or null). */
export function resolveSitePath(pathname: string): string | null {
  return candidatePaths(pathname)?.[0] ?? null;
}

function contentType(filePath: string): string {
  const dot = filePath.lastIndexOf(".");
  const ext = dot >= 0 ? filePath.slice(dot).toLowerCase() : "";
  return MIME[ext] ?? "application/octet-stream";
}

function cacheControl(filePath: string): string {
  if (filePath.includes("/_next/static/")) return "public, max-age=31536000, immutable";
  if (filePath.endsWith(".html") || filePath.endsWith(".txt")) {
    return "public, max-age=300, stale-while-revalidate=600";
  }
  return "public, max-age=3600";
}

const NOT_FOUND_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>404 — ROBOTICS ECOSYSTEM</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:system-ui,sans-serif;background:#0b1220;color:#e2e8f0;
display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center}
a{color:#5eead4}</style></head><body><div>
<h1>404</h1><p>Page not found.</p><p><a href="./">← ROBOTICS ECOSYSTEM home</a></p>
</div></body></html>`;

interface CacheEntry {
  bytes: ArrayBuffer;
  type: string;
  control: string;
  at: number;
}

const CACHE_TTL_MS = 60_000;

export function createHandler(fetchImpl: typeof fetch) {
  const cache = new Map<string, CacheEntry>();

  const load = async (rel: string): Promise<CacheEntry | null> => {
    const now = Date.now();
    const hit = cache.get(rel);
    if (hit && now - hit.at < CACHE_TTL_MS) return hit;
    for (const source of SOURCES) {
      try {
        const upstream = await fetchImpl(`${source}${rel}`);
        if (!upstream.ok) continue;
        const entry: CacheEntry = {
          bytes: await upstream.arrayBuffer(),
          type: contentType(rel),
          control: cacheControl(rel),
          at: now,
        };
        cache.set(rel, entry);
        return entry;
      } catch {
        // try next source
      }
    }
    return null;
  };

  return async (req: Request): Promise<Response> => {
    // Supabase's gateway strips "/functions/v1" from req.url; accept both.
    let { pathname } = new URL(req.url);
    if (pathname.startsWith("/functions/v1/")) pathname = pathname.slice("/functions/v1".length);
    const isRsc =
      req.headers.get("RSC") === "1" || req.headers.get("Next-Router-Prefetch") === "1";
    const candidates = candidatePaths(pathname, isRsc);

    if (candidates === null) {
      return new Response("Not found", { status: 404 });
    }

    for (const rel of candidates) {
      const entry = await load(rel);
      if (entry) return respond(req, entry.bytes, entry.type, entry.control);
    }

    // App-level 404 page for misses inside a product subdirectory.
    const m = candidates[0].match(/^\/(edu|lab)\//);
    if (m) {
      const app404 = await load(`/${m[1]}/404.html`);
      if (app404) return respond(req, app404.bytes, app404.type, app404.control, 404);
    }

    return new Response(NOT_FOUND_HTML, {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" },
    });
  };
}

function respond(
  req: Request,
  bytes: ArrayBuffer,
  type: string,
  control: string,
  status = 200,
): Response {
  const headers = new Headers({
    "content-type": type,
    "cache-control": control,
    "x-content-type-options": "nosniff",
  });
  if (req.method === "HEAD") return new Response(null, { status, headers });
  return new Response(bytes, { status, headers });
}

if (typeof Deno !== "undefined") {
  Deno.serve(createHandler(fetch));
}

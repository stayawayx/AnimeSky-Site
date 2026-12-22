// Shared Cloudflare Pages Functions types and HTTP/cache helpers.
// Uses standard Web/Workers globals without requiring extra runtime packages.

export interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  TMDB_READ_TOKEN?: string;
  MAL_CLIENT_ID?: string;
  MAL_CLIENT_SECRET?: string;
  ANILIST_CLIENT_ID?: string;
  ANILIST_CLIENT_SECRET?: string;
  OAUTH_REDIRECT_URL?: string;
  OAUTH_STATE_SECRET?: string;
}

export interface PagesContext<P extends Record<string, string> = Record<string, string>> {
  request: Request;
  env: Env;
  params: P;
  waitUntil: (promise: Promise<unknown>) => void;
  next: () => Promise<Response>;
}

export type CFHandler<P extends Record<string, string> = Record<string, string>> = (
  context: PagesContext<P>,
) => Promise<Response> | Response;

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders ?? {}),
    },
  });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

/** Read from Cloudflare Edge Cache (no-op in local environments without caches.default). */
export async function edgeCacheGet(cacheUrl: string): Promise<Response | null> {
  try {
    const cache = (caches as unknown as { default?: Cache })?.default;
    if (!cache) return null;
    const hit = await cache.match(new Request(cacheUrl, { method: 'GET' }));
    return hit ?? null;
  } catch {
    return null;
  }
}

/** Write a cacheable GET response to Cloudflare Edge Cache via waitUntil. */
export function edgeCachePut(
  ctx: PagesContext<any>,
  cacheUrl: string,
  response: Response,
): void {
  try {
    const cache = (caches as unknown as { default?: Cache })?.default;
    if (!cache) return;
    ctx.waitUntil(
      cache.put(new Request(cacheUrl, { method: 'GET' }), response.clone()).catch(() => {}),
    );
  } catch {
    // Ignore cache write errors
  }
}

export async function readJsonBody<T = Record<string, unknown>>(
  request: Request,
  maxBytes = 32768,
): Promise<T | null> {
  try {
    const text = await request.text();
    if (!text || text.length > maxBytes) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}


import { defineConfig, loadEnv, UserConfigExport, ConfigEnv } from 'vite';
import { Agent as HttpAgent } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** Parse `.dev.vars` (KEY=VALUE) when present so CF Functions secrets work in `npm run dev`. */
function loadDevVars(rootDir: string): Record<string, string> {
  const file = path.join(rootDir, '.dev.vars');
  if (!fs.existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const rawLine of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const CF_DEV_ROUTES: Array<{
  pattern: RegExp;
  modulePath: string;
  paramNames: string[];
}> = [
  {
    pattern: /^\/api\/v1\/health\/?$/,
    modulePath: '/functions/api/v1/health.ts',
    paramNames: [],
  },
  {
    pattern: /^\/api\/v1\/anime\/([^/]+)\/episodes\/?$/,
    modulePath: '/functions/api/v1/anime/[id]/episodes.ts',
    paramNames: ['id'],
  },
  {
    pattern: /^\/api\/v1\/anime\/([^/]+)\/logo\/?$/,
    modulePath: '/functions/api/v1/anime/[id]/logo.ts',
    paramNames: ['id'],
  },
  {
    pattern: /^\/api\/v1\/anime\/([^/]+)\/track\/?$/,
    modulePath: '/functions/api/v1/anime/[id]/track.ts',
    paramNames: ['id'],
  },
  {
    pattern: /^\/api\/v1\/anime\/([^/]+)\/ratings\/?$/,
    modulePath: '/functions/api/v1/anime/[id]/ratings.ts',
    paramNames: ['id'],
  },
  {
    pattern: /^\/api\/v1\/anime\/([^/]+)\/episode\/([^/]+)\/rating\/?$/,
    modulePath: '/functions/api/v1/anime/[id]/episode/[episode]/rating.ts',
    paramNames: ['id', 'episode'],
  },
  {
    pattern: /^\/api\/v1\/notifications\/?$/,
    modulePath: '/functions/api/v1/notifications/index.ts',
    paramNames: [],
  },
  {
    pattern: /^\/api\/v1\/notifications\/read-all\/?$/,
    modulePath: '/functions/api/v1/notifications/read-all.ts',
    paramNames: [],
  },
  {
    pattern: /^\/api\/v1\/notifications\/([^/]+)\/read\/?$/,
    modulePath: '/functions/api/v1/notifications/[id]/read.ts',
    paramNames: ['id'],
  },
  {
    pattern: /^\/api\/v1\/sync\/?$/,
    modulePath: '/functions/api/v1/sync/index.ts',
    paramNames: [],
  },
  {
    pattern: /^\/api\/v1\/sync\/callback\/?$/,
    modulePath: '/functions/api/v1/sync/callback.ts',
    paramNames: [],
  },
  {
    pattern: /^\/api\/v1\/sync\/update\/?$/,
    modulePath: '/functions/api/v1/sync/update.ts',
    paramNames: [],
  },
  {
    pattern: /^\/api\/v1\/sync\/score\/?$/,
    modulePath: '/functions/api/v1/sync/score.ts',
    paramNames: [],
  },
  {
    pattern: /^\/api\/v1\/sync\/([^/]+)\/authorize\/?$/,
    modulePath: '/functions/api/v1/sync/[provider]/authorize.ts',
    paramNames: ['provider'],
  },
  {
    pattern: /^\/api\/v1\/sync\/([^/]+)\/callback\/?$/,
    modulePath: '/functions/api/v1/sync/[provider]/callback.ts',
    paramNames: ['provider'],
  },
  {
    pattern: /^\/api\/v1\/sync\/([^/]+)\/?$/,
    modulePath: '/functions/api/v1/sync/[provider]/index.ts',
    paramNames: ['provider'],
  },
  {
    pattern: /^\/api\/v1\/import\/([^/]+)\/?$/,
    modulePath: '/functions/api/v1/import/[provider].ts',
    paramNames: ['provider'],
  },
  {
    pattern: /^\/api\/v1\/export\/([^/]+)\/?$/,
    modulePath: '/functions/api/v1/export/[provider].ts',
    paramNames: ['provider'],
  },
];

// This is a TypeScript Vite Config file.
// Comments are retained from both original configurations for clarity.
export default ({ mode }: ConfigEnv): UserConfigExport => {
  // Load environment variables and merge them with process.env
  // You can access Vite specific env variables here like VITE_NAME using process.env.VITE_NAME
  process.env = { ...process.env, ...loadEnv(mode, process.cwd(), '') };

  const SITE_ORIGIN = 'https://www.animesky.cv';
  const BROWSER_UA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
  const EXPLICIT_BACKEND = (
    process.env.VITE_BACKEND_ORIGIN ||
    process.env.BACKEND_ORIGIN ||
    ''
  ).replace(/\/+$/, '');
  const GRAPHQL_TARGET = (
    process.env.VITE_GRAPHQL_ORIGIN || 'https://graphql.anilist.co'
  ).replace(/\/+$/, '');

  // Metadata fans out in bursts (hero + rails + tabs). Keep-alive reuses the
  // TLS connection to the backend instead of paying a handshake per query.
  const keepAliveAgent = (target: string) =>
    target.startsWith('https:')
      ? new HttpsAgent({ keepAlive: true, maxSockets: 16 })
      : new HttpAgent({ keepAlive: true, maxSockets: 16 });

  const applyBackendHeaders = (proxyReq: any) => {
    proxyReq.setHeader('origin', SITE_ORIGIN);
    proxyReq.setHeader('referer', `${SITE_ORIGIN}/`);
    proxyReq.setHeader('accept', 'application/json');
    proxyReq.setHeader('accept-encoding', 'identity');
    proxyReq.setHeader('user-agent', BROWSER_UA);
    if (process.env.BACKEND_INTERNAL_TOKEN) {
      proxyReq.setHeader(
        'x-animesky-internal',
        process.env.BACKEND_INTERNAL_TOKEN,
      );
    }
  };

  const backendProxy = (target: string, timeout = 45_000) => ({
    target,
    changeOrigin: true,
    agent: keepAliveAgent(target),
    timeout,
    proxyTimeout: timeout,
    configure(proxy: any) {
      proxy.on('proxyReq', applyBackendHeaders);
    },
  });

  // Unique per build. The client compares this with localStorage and clears
  // ephemeral caches when a new deployment boots. The service worker is
  // stamped with the same value (plugin below) and swaps an open tab over to
  // the new build by comparing the two.
  const BUILD_ID = Date.now().toString(36);

  return defineConfig({
    define: {
      __BUILD_ID__: JSON.stringify(BUILD_ID),
    },
    plugins: [
      react(), // Using React plugin from Vite
      // Local Cloudflare Pages Functions runner for `npm run dev` (when no
      // external BACKEND_ORIGIN override is set). Executes `functions/api/v1/*`
      // directly in-process so `npm run dev` works standalone with zero proxy errors.
      {
        name: 'animesky-cf-functions-dev',
        apply: 'serve',
        configureServer(server) {
          if (EXPLICIT_BACKEND) return;
          const devCache = new Map<
            string,
            { status: number; headers: [string, string][]; body: string; expiresAt: number }
          >();

          server.middlewares.use(async (req, res, next) => {
            const rawUrl = req.url || '';
            if (!rawUrl.startsWith('/api/v1/') || rawUrl.startsWith('/api/v1/graphql')) {
              return next();
            }

            const host = req.headers.host || 'localhost:3000';
            const fullUrl = new URL(rawUrl, `http://${host}`);
            const pathname = fullUrl.pathname;

            let matched: {
              modulePath: string;
              params: Record<string, string>;
            } | null = null;
            for (const route of CF_DEV_ROUTES) {
              const m = route.pattern.exec(pathname);
              if (m) {
                const params: Record<string, string> = {};
                route.paramNames.forEach((name, idx) => {
                  params[name] = decodeURIComponent(m[idx + 1] || '');
                });
                matched = { modulePath: route.modulePath, params };
                break;
              }
            }

            if (!matched) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'not found' }));
              return;
            }

            const method = (req.method || 'GET').toUpperCase();
            const cacheKey = `${method}:${pathname}`;
            if (method === 'GET') {
              const hit = devCache.get(cacheKey);
              if (hit && Date.now() < hit.expiresAt) {
                res.statusCode = hit.status;
                for (const [k, v] of hit.headers) res.setHeader(k, v);
                res.end(hit.body);
                return;
              }
            }

            try {
              const mod = await server.ssrLoadModule(matched.modulePath);
              const handlerName = `onRequest${method.charAt(0)}${method.slice(1).toLowerCase()}`;
              const handler = mod[handlerName] || mod.onRequest;
              if (typeof handler !== 'function') {
                res.statusCode = 405;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'method not allowed' }));
                return;
              }

              const headers = new Headers();
              for (const [key, value] of Object.entries(req.headers)) {
                if (value === undefined) continue;
                headers.set(key, Array.isArray(value) ? value.join(', ') : value);
              }

              let bodyBuf: Uint8Array | undefined;
              if (method !== 'GET' && method !== 'HEAD') {
                const chunks: Buffer[] = [];
                for await (const chunk of req) {
                  chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
                }
                if (chunks.length > 0) {
                  bodyBuf = new Uint8Array(Buffer.concat(chunks));
                }
              }

              const webReq = new Request(fullUrl.toString(), {
                method,
                headers,
                body: bodyBuf as BodyInit | undefined,
              });
              const env = { ...process.env, ...loadDevVars(process.cwd()) };
              const webRes: Response = await handler({
                request: webReq,
                env,
                params: matched.params,
                waitUntil: (p: Promise<unknown>) => {
                  void p.catch(() => {});
                },
                next: async () => new Response(null, { status: 404 }),
              });

              const responseText = await webRes.text();
              const resHeaders: [string, string][] = [];
              webRes.headers.forEach((v, k) => {
                resHeaders.push([k, v]);
                res.setHeader(k, v);
              });

              if (method === 'GET' && webRes.status === 200) {
                const cc = webRes.headers.get('cache-control') || '';
                const maxAgeMatch = /(?:s-maxage|max-age)=(\d+)/i.exec(cc);
                const ttlSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 0;
                if (ttlSec > 0) {
                  devCache.set(cacheKey, {
                    status: webRes.status,
                    headers: resHeaders,
                    body: responseText,
                    expiresAt: Date.now() + Math.min(ttlSec, 1800) * 1000,
                  });
                }
              }

              res.statusCode = webRes.status;
              res.end(responseText);
            } catch (err) {
              console.error(`[cf-functions-dev] ${method} ${pathname}:`, err);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'internal dev function error' }));
            }
          });
        },
      },
      // Dev-server plugin: same-origin /health for local dev
      {
        name: 'animesky-health-endpoint',
        configureServer(server) {
          server.middlewares.use('/health', (_req, res) => {
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                status: 'ok',
                timestamp: new Date().toISOString(),
                version: '1.14.2',
              }),
            );
          });
        },
      },
      // Stamps the service worker with the build it ships with, for
      // public/sw-recovery.js.
      {
        name: 'animesky-sw-build-stamp',
        apply: 'build',
        generateBundle() {
          this.emitFile({
            type: 'asset',
            // Carries the build in its URL, so no cache can hand a new
            // worker an older stamp.
            fileName: `sw-build-${BUILD_ID}.js`,
            source: `self.__ANIMESKY_BUILD = ${JSON.stringify(BUILD_ID)};\n`,
          });
        },
      },
      // Service worker + PWA registration (/sw.js + registerSW.js)
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'script', // emits <script id="vite-plugin-pwa:register-sw" src="/registerSW.js">
        filename: 'sw.js', // live registers '/sw.js' with scope '/'
        manifest: false, // public/manifest.json is hand-maintained (Anime Sky branding)
        workbox: {
          // Precache the SHELL (css/fonts/svg) and no HTML. Precaching every
          // JS chunk made a first visit download ~2.5MB of lazy player code
          // in the background, competing with the page's own API calls and
          // images on slow connections. Lazy chunks are runtime-cached
          // CacheFirst instead — they're content-hashed immutable URLs, so
          // a cache hit is always correct.
          //
          // index.html is left out on purpose. The worker answers a request
          // for any precached file from its own copy before the routes below
          // are consulted, and it reads `/` as `/index.html`. With the page
          // precached, the first visit after a deployment was handed the
          // previous version's page by the old worker: the old UI first, then
          // a reload, whatever the connection. Offline, the page comes from
          // the last good copy the navigation route kept instead.
          globPatterns: ['**/*.{css,woff2,svg}'],
          // Navigation must always try the network first. The old
          // navigateFallback served the precached index before the network,
          // so after a deployment an old cached index could point at deleted
          // hashed chunks — a white screen, especially on iOS Safari/PWA
          // where service-worker updates can lag. NetworkFirst keeps the
          // deployed shell fresh and falls back to the last good document
          // only when the network is unavailable. The wait is long enough
          // that a slow connection still gets the deployed page rather than
          // the previous one: showing that first is what made the site look
          // out of date until it reloaded.
          cleanupOutdatedCaches: true,
          // Swaps already-open tabs over to the new build once per
          // deployment — only the ones still running the previous build,
          // plus any left blank on a page whose files the deploy deleted.
          importScripts: [`/sw-build-${BUILD_ID}.js`, '/sw-recovery.js'],
          // Disable the plugin's default navigation route. A precached
          // index.html is served before the network after a deploy and can
          // point at deleted hashed chunks — the iOS blank-screen failure.
          // Navigation is handled by the NetworkFirst route below.
          navigateFallback: null as unknown as string,
          runtimeCaching: [
            {
              urlPattern: ({ request }: { request: Request }) =>
                request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'animesky-documents-v2',
                networkTimeoutSeconds: 20,
                expiration: { maxEntries: 8 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              urlPattern: ({ url }: { url: URL }) =>
                url.pathname.startsWith('/assets/') ||
                url.pathname === '/registerSW.js',
              handler: 'CacheFirst',
              options: {
                cacheName: 'animesky-assets',
                expiration: { maxEntries: 80, maxAgeSeconds: 365 * 24 * 60 * 60 },
                cacheableResponse: { statuses: [200] },
              },
            },
          ],
          // Take control ASAP: without clientsClaim, tabs opened before a
          // deploy keep running the old bundle for hours (SPA navigation
          // never reloads), so stale code keeps reading/writing stale
          // shapes. skipWaiting activates the new worker immediately,
          // clientsClaim hands existing tabs over on next navigation.
          skipWaiting: true,
          clientsClaim: true,
        },
      }),
    ],

    build: {
      chunkSizeWarningLimit: 2000, // Control the size before showing a warning for chunk size
      outDir: 'dist', // Specify your desired output directory
      // Vite's modern default can emit syntax newer than older iPhones
      // accept; a blank page on every route is the usual symptom. Target
      // Safari 14 (iOS 14+) so the entry bundle parses on older iOS Safari.
      target: 'safari14',
      cssTarget: 'safari14',
      rollupOptions: {
        output: {
          // Vite 8 / Rolldown: advancedChunks replaces the old
          // manualChunks map. Keep React in its own long-lived chunk.
          advancedChunks: {
            groups: [
              {
                name: 'vendor',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              },
            ],
          },
        } as any,
      },
    },

    server: {
    proxy: {
      // Optional GraphQL mirror proxy when VITE_GRAPHQL_HOST_B64 is set.
      '/api/v1/graphql': backendProxy(GRAPHQL_TARGET, 15_000),
      // Only proxy /api/v1 externally when an explicit backend origin is set;
      // otherwise `animesky-cf-functions-dev` runs `functions/api/v1/*` directly.
      ...(EXPLICIT_BACKEND
        ? {
            '/api/v1': backendProxy(EXPLICIT_BACKEND),
            '/health': backendProxy(EXPLICIT_BACKEND, 10_000),
          }
        : {}),
    },
      port: parseInt(process.env.VITE_PORT || '3000'),
      open: true, // Automatically open the default browser when starting the server
      cors: true,
    },
    preview: {
      port: parseInt(process.env.VITE_PORT || '3000'),
    },
  });
};

// GET /api/v1/anime/{id}/track
// Cloudflare Pages Function: returns { sub: number, dub: number } via ani.pm + edge-cached fallback.

import {
  edgeCacheGet,
  edgeCachePut,
  errorResponse,
  jsonResponse,
  type CFHandler,
  type PagesContext,
} from '../../../../_lib/types';

const FALLBACK_URL =
  'https://raw.githubusercontent.com/thaware12/ani-dub-sub-list/main/data/progress.json';

interface TrackCounts {
  sub: number;
  dub: number;
}

async function fetchAniPmTrack(id: number): Promise<TrackCounts | null> {
  try {
    const res = await fetch(`https://ani.pm/api/anime/ani/${id}?phase=core`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json',
        Referer: 'https://ani.pm/',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: {
        sub?: number;
        dub?: number;
        episodes?: { sub?: number; dub?: number };
      };
      sub?: number;
      dub?: number;
    };
    const sub = Number(
      data?.data?.episodes?.sub ?? data?.data?.sub ?? data?.sub ?? 0,
    );
    const dub = Number(
      data?.data?.episodes?.dub ?? data?.data?.dub ?? data?.dub ?? 0,
    );
    if (sub <= 0 && dub <= 0) return null;
    return { sub: Math.max(0, Math.floor(sub)), dub: Math.max(0, Math.floor(dub)) };
  } catch {
    return null;
  }
}

async function fetchFallbackDataset(
  ctx: PagesContext<any>,
): Promise<Record<string, { sub?: number; dub?: number }> | null> {
  const datasetCacheUrl = `${new URL(ctx.request.url).origin}/__cache/track-progress-v1.json`;
  const cached = await edgeCacheGet(datasetCacheUrl);
  if (cached) {
    try {
      return (await cached.json()) as Record<string, { sub?: number; dub?: number }>;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(FALLBACK_URL, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const text = await res.text();
    const parsed = JSON.parse(text) as Record<string, { sub?: number; dub?: number }>;
    edgeCachePut(
      ctx,
      datasetCacheUrl,
      new Response(text, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=21600, s-maxage=21600',
        },
      }),
    );
    return parsed;
  } catch {
    return null;
  }
}

export const onRequestGet: CFHandler<{ id: string }> = async (ctx) => {
  const id = Number.parseInt(ctx.params.id, 10);
  if (!Number.isFinite(id) || id <= 0) {
    return errorResponse('invalid anime ID', 400);
  }

  const cacheUrl = `${new URL(ctx.request.url).origin}/api/v1/anime/${id}/track`;
  const cached = await edgeCacheGet(cacheUrl);
  if (cached) return cached;

  // Try ani.pm first; if Cloudflare IP is blocked or title missing, fall back
  // to the edge-cached static dataset.
  let counts = await fetchAniPmTrack(id);
  if (!counts) {
    const dataset = await fetchFallbackDataset(ctx);
    const entry = dataset?.[String(id)];
    if (entry && (Number(entry.sub) > 0 || Number(entry.dub) > 0)) {
      counts = {
        sub: Math.max(0, Math.floor(Number(entry.sub) || 0)),
        dub: Math.max(0, Math.floor(Number(entry.dub) || 0)),
      };
    }
  }

  if (!counts) {
    return jsonResponse(
      { error: 'anime not found' },
      404,
      { 'Cache-Control': 'public, max-age=120, s-maxage=120' },
    );
  }

  const response = jsonResponse(counts, 200, {
    'Cache-Control': 'public, max-age=300, s-maxage=1800',
  });
  edgeCachePut(ctx, cacheUrl, response);
  return response;
};


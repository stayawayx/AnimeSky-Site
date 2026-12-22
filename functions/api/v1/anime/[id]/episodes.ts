// GET /api/v1/anime/{id}/episodes
// Cloudflare Pages Function: merges AniZip + AniList + optional TMDB metadata with Edge Caching.

import {
  edgeCacheGet,
  edgeCachePut,
  errorResponse,
  jsonResponse,
  type CFHandler,
} from '../../../../_lib/types';
import { queryAniList } from '../../../../_lib/anilist';

interface AniZipEpisode {
  episodeNumber?: number;
  title?: { en?: string; 'x-jat'?: string; ja?: string };
  overview?: string;
  image?: string;
  airdate?: string;
}

interface AniZipPayload {
  episodes?: Record<string, AniZipEpisode>;
  mappings?: {
    themoviedb_id?: number | string;
    mal_id?: number;
  };
  episodeCount?: number;
}

interface TmdbEpisode {
  episode_number: number;
  name?: string;
  overview?: string;
  still_path?: string | null;
  air_date?: string | null;
}

const GENERIC_EP_RE = /^(?:(?:episode|ep)\s*)?\d+(?:\s*(?:[·.-]\s*\d+\s*[ps]))?$/i;
const PLACEHOLDER_TITLE_RE = /^(?:tba|tbd|untitled|unknown)$/i;

function isPublishedTitle(title?: string | null): boolean {
  const t = (title || '').trim();
  if (!t) return false;
  if (GENERIC_EP_RE.test(t)) return false;
  if (PLACEHOLDER_TITLE_RE.test(t)) return false;
  return true;
}

function pickAniZipTitle(ep?: AniZipEpisode): string {
  if (!ep?.title) return '';
  return (ep.title.en || ep.title['x-jat'] || ep.title.ja || '').trim();
}

async function fetchAniZip(anilistId: number): Promise<AniZipPayload | null> {
  try {
    const res = await fetch(
      `https://api.ani.zip/mappings?anilist_id=${anilistId}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) return null;
    return (await res.json()) as AniZipPayload;
  } catch {
    return null;
  }
}

async function fetchTmdbSeasonEpisodes(
  tmdbId: number,
  token: string,
): Promise<Map<number, TmdbEpisode>> {
  const out = new Map<number, TmdbEpisode>();
  if (!tmdbId || !token) return out;
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/tv/${tmdbId}/season/1?language=en-US`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      },
    );
    if (!res.ok) return out;
    const data = (await res.json()) as { episodes?: TmdbEpisode[] };
    for (const ep of data.episodes ?? []) {
      if (ep?.episode_number > 0) {
        out.set(ep.episode_number, ep);
      }
    }
  } catch {
    // Non-fatal: AniZip / AniList fallback covers episodes
  }
  return out;
}

export const onRequestGet: CFHandler<{ id: string }> = async (ctx) => {
  const id = Number.parseInt(ctx.params.id, 10);
  if (!Number.isFinite(id) || id <= 0) {
    return errorResponse('invalid anime ID', 400);
  }

  // Canonical cache URL (strip `_v` cache-buster query param so Cloudflare Edge serves hits)
  const cacheUrl = `${new URL(ctx.request.url).origin}/api/v1/anime/${id}/episodes`;
  const cached = await edgeCacheGet(cacheUrl);
  if (cached) return cached;

  const [aniZip, anilistData] = await Promise.all([
    fetchAniZip(id),
    queryAniList<{
      Media?: {
        id?: number;
        episodes?: number | null;
        format?: string | null;
        status?: string | null;
        coverImage?: { extraLarge?: string | null; large?: string | null };
        bannerImage?: string | null;
        nextAiringEpisode?: { episode?: number | null } | null;
      };
    }>(
      `query ($id: Int) {
        Media(id: $id, type: ANIME) {
          id
          episodes
          format
          status
          coverImage { extraLarge large }
          bannerImage
          nextAiringEpisode { episode }
        }
      }`,
      { id },
    ).catch(() => null),
  ]);

  const media = anilistData?.Media;
  const isMovie = (media?.format || '').toUpperCase() === 'MOVIE';
  const fallbackThumb =
    media?.bannerImage ||
    media?.coverImage?.extraLarge ||
    media?.coverImage?.large ||
    '';

  // Index numeric AniZip episodes
  const azByNum = new Map<number, AniZipEpisode>();
  let azMaxNum = 0;
  for (const [key, ep] of Object.entries(aniZip?.episodes ?? {}) as Array<[string, AniZipEpisode]>) {
    const num = Number(ep?.episodeNumber ?? key);
    if (Number.isInteger(num) && num > 0) {
      azByNum.set(num, ep);
      if (num > azMaxNum) azMaxNum = num;
    }
  }

  // Determine episode count (AniList episodes → nextAiringEpisode → AniZip → Movie=1)
  let episodeCount = Number(media?.episodes || 0);
  if (episodeCount <= 0) {
    const nextEp = Number(media?.nextAiringEpisode?.episode || 0);
    if (nextEp > 1) episodeCount = nextEp - 1;
  }
  if (episodeCount <= 0 && azMaxNum > 0) {
    episodeCount = azMaxNum;
  }
  if (episodeCount <= 0 && Number(aniZip?.episodeCount || 0) > 0) {
    episodeCount = Number(aniZip?.episodeCount || 0);
  }
  if (episodeCount <= 0 && isMovie && media?.status !== 'NOT_YET_RELEASED') {
    episodeCount = 1;
  }

  // Optional TMDB enrichment for titles & stills when token is configured and non-movie
  const tmdbId = Number(aniZip?.mappings?.themoviedb_id || 0);
  const tmdbEps =
    !isMovie && tmdbId > 0 && ctx.env.TMDB_READ_TOKEN && episodeCount <= 100
      ? await fetchTmdbSeasonEpisodes(tmdbId, ctx.env.TMDB_READ_TOKEN)
      : new Map<number, TmdbEpisode>();

  const total = Math.min(Math.max(episodeCount, azMaxNum), 2000);
  const episodes = [];
  for (let n = 1; n <= total; n += 1) {
    const az = azByNum.get(n);
    const tm = tmdbEps.get(n);

    const tmTitle = (tm?.name || '').trim();
    const azTitle = pickAniZipTitle(az);
    const title = isPublishedTitle(tmTitle)
      ? tmTitle
      : isPublishedTitle(azTitle)
        ? azTitle
        : `Episode ${n}`;

    const tmThumb = tm?.still_path
      ? `https://image.tmdb.org/t/p/w780${tm.still_path}`
      : '';
    const azThumb = (az?.image || '').trim();
    const thumbnail = tmThumb || azThumb || fallbackThumb;

    const description =
      (tm?.overview || '').trim() || (az?.overview || '').trim() || null;
    const airdate =
      (tm?.air_date || '').trim() || (az?.airdate || '').trim() || null;

    episodes.push({
      number: n,
      title,
      thumbnail,
      description,
      airdate,
    });
  }

  const response = jsonResponse(
    { episodes },
    200,
    {
      'Cache-Control': 'public, max-age=300, s-maxage=1800',
    },
  );
  if (episodes.length > 0) {
    edgeCachePut(ctx, cacheUrl, response);
  }
  return response;
};


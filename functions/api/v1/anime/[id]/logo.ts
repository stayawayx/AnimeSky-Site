// GET /api/v1/anime/{id}/logo
// Resolves transparent anime title logo (wordmark) with a multi-source chain:
//   1. TMDB `/images` (when TMDB_READ_TOKEN is configured — best coverage for brand-new titles)
//   2. AniZip `Clearlogo` (free, zero-key TVDB clearlogo)
//   3. Metahub IMDB logo CDN (free, zero-key transparent PNG via AniZip imdb_id)
// Cached 24h at Cloudflare Edge.

import {
  edgeCacheGet,
  edgeCachePut,
  errorResponse,
  jsonResponse,
  type CFHandler,
} from '../../../../_lib/types';
import { queryAniList } from '../../../../_lib/anilist';

interface TmdbLogoImage {
  file_path?: string;
  iso_639_1?: string | null;
  vote_average?: number;
  width?: number;
}

interface AniZipLogoPayload {
  images?: Array<{ coverType?: string; url?: string }>;
  mappings?: {
    themoviedb_id?: number | string;
    imdb_id?: string | null;
    type?: string;
  };
}

function pickBestLogo(logos: TmdbLogoImage[] = []): string {
  if (!logos.length) return '';
  const ranked = [...logos]
    .filter((l) => Boolean(l?.file_path))
    .sort((a, b) => {
      const langScore = (l: TmdbLogoImage) =>
        l.iso_639_1 === 'en' ? 2 : l.iso_639_1 == null ? 1 : 0;
      const diff = langScore(b) - langScore(a);
      if (diff !== 0) return diff;
      return (b.vote_average || 0) - (a.vote_average || 0);
    });
  const best = ranked[0]?.file_path;
  return best ? `https://image.tmdb.org/t/p/w500${best}` : '';
}

async function fetchTmdbImagesLogo(
  kind: 'tv' | 'movie',
  tmdbId: number,
  token: string,
): Promise<string> {
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/${kind}/${tmdbId}/images?include_image_language=en,null`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      },
    );
    if (!res.ok) return '';
    const data = (await res.json()) as { logos?: TmdbLogoImage[] };
    return pickBestLogo(data.logos);
  } catch {
    return '';
  }
}

async function searchTmdbLogoByTitle(
  kind: 'tv' | 'movie',
  title: string,
  token: string,
): Promise<string> {
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/search/${kind}?query=${encodeURIComponent(title)}&language=en-US`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      },
    );
    if (!res.ok) return '';
    const data = (await res.json()) as { results?: Array<{ id?: number }> };
    const firstId = Number(data.results?.[0]?.id || 0);
    if (!firstId) return '';
    return fetchTmdbImagesLogo(kind, firstId, token);
  } catch {
    return '';
  }
}

async function verifyMetahubLogo(imdbId?: string | null): Promise<string> {
  const clean = (imdbId || '').trim();
  if (!/^tt\d+$/i.test(clean)) return '';
  const url = `https://images.metahub.space/logo/medium/${clean}/img`;
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.startsWith('image/')) return url;
  } catch {
    // ignore
  }
  return '';
}

export const onRequestGet: CFHandler<{ id: string }> = async (ctx) => {
  const id = Number.parseInt(ctx.params.id, 10);
  if (!Number.isFinite(id) || id <= 0) {
    return errorResponse('invalid anime ID', 400);
  }

  const cacheUrl = `${new URL(ctx.request.url).origin}/api/v1/anime/${id}/logo`;
  const cached = await edgeCacheGet(cacheUrl);
  if (cached) return cached;

  const token = (ctx.env.TMDB_READ_TOKEN || '').trim();

  const [aniZip, anilistData] = await Promise.all([
    fetch(`https://api.ani.zip/mappings?anilist_id=${id}`, {
      headers: { Accept: 'application/json' },
    })
      .then((r) => (r.ok ? (r.json() as Promise<AniZipLogoPayload>) : null))
      .catch(() => null),
    token
      ? queryAniList<{
          Media?: {
            format?: string | null;
            title?: {
              english?: string | null;
              userPreferred?: string | null;
              romaji?: string | null;
            };
          };
        }>(
          `query ($id: Int) {
            Media(id: $id, type: ANIME) {
              format
              title { english userPreferred romaji }
            }
          }`,
          { id },
        ).catch(() => null)
      : Promise.resolve(null),
  ]);

  const media = anilistData?.Media;
  const kind: 'tv' | 'movie' =
    (media?.format || aniZip?.mappings?.type || '').toUpperCase() === 'MOVIE'
      ? 'movie'
      : 'tv';

  let logo = '';

  // 1. TMDB (if TMDB_READ_TOKEN is configured)
  if (token) {
    const tmdbId = Number(aniZip?.mappings?.themoviedb_id || 0);
    if (tmdbId > 0) {
      logo = await fetchTmdbImagesLogo(kind, tmdbId, token);
    }
    if (!logo && media?.title) {
      const candidates = [
        ...new Set(
          [media.title.english, media.title.userPreferred, media.title.romaji]
            .map((t) => (t || '').trim())
            .filter(Boolean),
        ),
      ];
      for (const title of candidates) {
        logo = await searchTmdbLogoByTitle(kind, title, token);
        if (logo) break;
      }
    }
  }

  // 2. Zero-key fallback: AniZip transparent Clearlogo (.png / .webp only)
  if (!logo && Array.isArray(aniZip?.images)) {
    const clearlogo = aniZip.images.find(
      (img) =>
        img?.url &&
        /\.(?:png|webp)(?:$|\?)/i.test(img.url) &&
        /clearlogo|logo/i.test(String(img.coverType || '')),
    );
    if (clearlogo?.url) logo = clearlogo.url;
  }

  // 3. Zero-key fallback: Metahub transparent PNG via IMDB ID
  if (!logo && aniZip?.mappings?.imdb_id) {
    logo = await verifyMetahubLogo(aniZip.mappings.imdb_id);
  }

  if (!logo) {
    const notFound = jsonResponse(
      { error: 'logo not found' },
      404,
      { 'Cache-Control': 'public, max-age=600, s-maxage=3600' },
    );
    edgeCachePut(ctx, cacheUrl, notFound);
    return notFound;
  }

  const response = jsonResponse(
    { logo },
    200,
    { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
  );
  edgeCachePut(ctx, cacheUrl, response);
  return response;
};

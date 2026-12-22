// AniList GraphQL helpers for Cloudflare Pages Functions (episodes, logos, sync, import/export).

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';

export async function queryAniList<T = any>(
  query: string,
  variables: Record<string, unknown> = {},
  accessToken?: string,
): Promise<T | null> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    if (res.status === 429) {
      const retryAfter = res.headers.get('Retry-After') || '60';
      throw new Error(`AniList rate limit (429), retry after ${retryAfter}s`);
    }
    return null;
  }

  const json = (await res.json()) as { data?: T; errors?: Array<{ message?: string }> };
  if (json.errors?.length && !json.data) {
    throw new Error(json.errors[0]?.message || 'AniList GraphQL error');
  }
  return json.data ?? null;
}

export async function anilistToMalId(anilistId: number): Promise<number> {
  const data = await queryAniList<{ Media?: { idMal?: number | null } }>(
    `query ($id: Int) { Media(id: $id, type: ANIME) { idMal } }`,
    { id: anilistId },
  );
  return Number(data?.Media?.idMal || 0);
}

export async function resolveMalIdsToAniList(
  malIds: number[],
): Promise<Map<number, { anilistId: number; title: string; image: string; episodes: number; finished: boolean }>> {
  const map = new Map<
    number,
    { anilistId: number; title: string; image: string; episodes: number; finished: boolean }
  >();
  const unique = [...new Set(malIds.filter((n) => Number.isFinite(n) && n > 0))];
  for (let i = 0; i < unique.length; i += 50) {
    const chunk = unique.slice(i, i + 50);
    const data = await queryAniList<{
      Page?: {
        media?: Array<{
          id: number;
          idMal?: number | null;
          episodes?: number | null;
          status?: string | null;
          title?: { english?: string | null; romaji?: string | null; userPreferred?: string | null };
          coverImage?: { extraLarge?: string | null; large?: string | null };
        }>;
      };
    }>(
      `query ($ids: [Int]) {
        Page(perPage: 50) {
          media(idMal_in: $ids, type: ANIME) {
            id
            idMal
            episodes
            status
            title { english romaji userPreferred }
            coverImage { extraLarge large }
          }
        }
      }`,
      { ids: chunk },
    );

    for (const m of data?.Page?.media ?? []) {
      if (m.idMal && m.id) {
        map.set(m.idMal, {
          anilistId: m.id,
          title: m.title?.english || m.title?.romaji || m.title?.userPreferred || `Anime #${m.id}`,
          image: m.coverImage?.extraLarge || m.coverImage?.large || '',
          episodes: Number(m.episodes || 0),
          finished: m.status === 'FINISHED',
        });
      }
    }
  }
  return map;
}

export async function fetchAniListBatchMeta(
  anilistIds: number[],
): Promise<Map<number, { malId: number; title: string; image: string; episodes: number; finished: boolean }>> {
  const map = new Map<
    number,
    { malId: number; title: string; image: string; episodes: number; finished: boolean }
  >();
  const unique = [...new Set(anilistIds.filter((n) => Number.isFinite(n) && n > 0))];
  for (let i = 0; i < unique.length; i += 50) {
    const chunk = unique.slice(i, i + 50);
    const data = await queryAniList<{
      Page?: {
        media?: Array<{
          id: number;
          idMal?: number | null;
          episodes?: number | null;
          status?: string | null;
          title?: { english?: string | null; romaji?: string | null; userPreferred?: string | null };
          coverImage?: { extraLarge?: string | null; large?: string | null };
        }>;
      };
    }>(
      `query ($ids: [Int]) {
        Page(perPage: 50) {
          media(id_in: $ids, type: ANIME) {
            id
            idMal
            episodes
            status
            title { english romaji userPreferred }
            coverImage { extraLarge large }
          }
        }
      }`,
      { ids: chunk },
    );

    for (const m of data?.Page?.media ?? []) {
      if (m.id) {
        map.set(m.id, {
          malId: Number(m.idMal || 0),
          title: m.title?.english || m.title?.romaji || m.title?.userPreferred || `Anime #${m.id}`,
          image: m.coverImage?.extraLarge || m.coverImage?.large || '',
          episodes: Number(m.episodes || 0),
          finished: m.status === 'FINISHED',
        });
      }
    }
  }
  return map;
}


// POST /api/v1/import/{provider} — pulls the user's MAL or AniList library into
// Supabase bookmarks, watch_history, and episode_ratings.

import { errorResponse, jsonResponse, type CFHandler } from '../../../_lib/types';
import { requireAuthUser, supabaseRest } from '../../../_lib/supabase';
import { queryAniList, resolveMalIdsToAniList } from '../../../_lib/anilist';
import {
  loadSyncTokens,
  refreshProviderToken,
  type SyncProvider,
} from '../../../_lib/syncTokens';

interface ProviderEntry {
  animeId: number;
  title: string;
  image: string;
  progress: number;
  score: number; // 1-10, 0 = unset
  status: string; // CURRENT | PLANNING | COMPLETED | PAUSED | DROPPED | REPEATING
  totalEpisodes: number;
}

const FULL_EPISODE_SECONDS = 1440;
const MAX_SYNTHETIC_WATCH_ROWS = 2500;

function normalizeMalStatus(s?: string): string {
  switch ((s || '').toLowerCase()) {
    case 'completed':
      return 'COMPLETED';
    case 'on_hold':
      return 'PAUSED';
    case 'dropped':
      return 'DROPPED';
    case 'plan_to_watch':
      return 'PLANNING';
    default:
      return 'CURRENT';
  }
}

function normalizeAniListStatus(s?: string): string {
  switch ((s || '').toUpperCase()) {
    case 'COMPLETED':
      return 'COMPLETED';
    case 'REPEATING':
      return 'REPEATING';
    case 'PAUSED':
      return 'PAUSED';
    case 'DROPPED':
      return 'DROPPED';
    case 'PLANNING':
      return 'PLANNING';
    default:
      return 'CURRENT';
  }
}

async function fetchAniListLibrary(accessToken: string): Promise<ProviderEntry[]> {
  const viewer = await queryAniList<{ Viewer?: { id?: number } }>(
    `query { Viewer { id } }`,
    {},
    accessToken,
  );
  const viewerId = viewer?.Viewer?.id;
  if (!viewerId) throw new Error('Could not resolve AniList user');

  const data = await queryAniList<{
    MediaListCollection?: {
      lists?: Array<{
        entries?: Array<{
          status?: string;
          progress?: number;
          score?: number;
          media?: {
            id?: number;
            episodes?: number | null;
            title?: { english?: string | null; romaji?: string | null; userPreferred?: string | null };
            coverImage?: { extraLarge?: string | null; large?: string | null };
          };
        }>;
      }>;
    };
  }>(
    `query ($userId: Int) {
      MediaListCollection(userId: $userId, type: ANIME) {
        lists {
          entries {
            status
            progress
            score(format: POINT_10)
            media {
              id
              episodes
              title { english romaji userPreferred }
              coverImage { extraLarge large }
            }
          }
        }
      }
    }`,
    { userId: viewerId },
    accessToken,
  );

  const byId = new Map<number, ProviderEntry>();
  for (const list of data?.MediaListCollection?.lists ?? []) {
    for (const e of list.entries ?? []) {
      const id = Number(e.media?.id || 0);
      if (!id) continue;
      byId.set(id, {
        animeId: id,
        title:
          e.media?.title?.english ||
          e.media?.title?.romaji ||
          e.media?.title?.userPreferred ||
          `Anime #${id}`,
        image: e.media?.coverImage?.extraLarge || e.media?.coverImage?.large || '',
        progress: Math.max(0, Math.floor(Number(e.progress || 0))),
        score: Math.max(0, Math.min(10, Math.round(Number(e.score || 0)))),
        status: normalizeAniListStatus(e.status),
        totalEpisodes: Math.max(0, Math.floor(Number(e.media?.episodes || 0))),
      });
    }
  }
  return [...byId.values()];
}

async function fetchMalLibrary(
  accessToken: string,
): Promise<{ entries: ProviderEntry[]; unmapped: number }> {
  const rawItems: Array<{
    malId: number;
    progress: number;
    score: number;
    status: string;
  }> = [];

  let nextUrl: string | null =
    'https://api.myanimelist.net/v2/users/@me/animelist?fields=list_status&limit=500';
  let pages = 0;

  while (nextUrl && pages < 5) {
    pages += 1;
    const res = await fetch(nextUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new Error(`MAL library fetch failed (${res.status})`);
    const page = (await res.json()) as {
      data?: Array<{
        node?: { id?: number };
        list_status?: {
          status?: string;
          num_episodes_watched?: number;
          score?: number;
        };
      }>;
      paging?: { next?: string };
    };
    for (const row of page.data ?? []) {
      const malId = Number(row.node?.id || 0);
      if (!malId) continue;
      rawItems.push({
        malId,
        progress: Math.max(0, Math.floor(Number(row.list_status?.num_episodes_watched || 0))),
        score: Math.max(0, Math.min(10, Math.round(Number(row.list_status?.score || 0)))),
        status: normalizeMalStatus(row.list_status?.status),
      });
    }
    nextUrl = page.paging?.next || null;
  }

  const mapped = await resolveMalIdsToAniList(rawItems.map((i) => i.malId));
  const entries: ProviderEntry[] = [];
  let unmapped = 0;
  for (const item of rawItems) {
    const meta = mapped.get(item.malId);
    if (!meta) {
      unmapped += 1;
      continue;
    }
    entries.push({
      animeId: meta.anilistId,
      title: meta.title,
      image: meta.image,
      progress: item.progress,
      score: item.score,
      status: item.status,
      totalEpisodes: meta.episodes,
    });
  }
  return { entries, unmapped };
}

export const onRequestPost: CFHandler<{ provider: string }> = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const provider = ctx.params.provider;
  if (provider !== 'mal' && provider !== 'anilist') {
    return errorResponse('unknown sync provider', 400);
  }

  const tokens = await loadSyncTokens(ctx.env, user.id, user.token);
  const rawToken = tokens[provider as SyncProvider];
  if (!rawToken?.access_token) {
    return errorResponse(`${provider} is not connected, connect it in Settings first`, 404);
  }

  let token;
  try {
    token = await refreshProviderToken(ctx.env, user.id, provider, rawToken, user.token);
  } catch (err) {
    return errorResponse(`sync session expired: ${(err as Error).message}`, 401);
  }

  let entries: ProviderEntry[];
  let unmapped = 0;
  try {
    if (provider === 'anilist') {
      entries = await fetchAniListLibrary(token.access_token);
    } else {
      const res = await fetchMalLibrary(token.access_token);
      entries = res.entries;
      unmapped = res.unmapped;
    }
  } catch (err) {
    return errorResponse(`Import failed: ${(err as Error).message}`, 502);
  }

  // Load existing bookmarks for diff count
  const existingRes = await supabaseRest(
    ctx.env,
    `/rest/v1/bookmarks?select=anime_id,status&user_id=eq.${encodeURIComponent(user.id)}&limit=2000`,
    { userToken: user.token },
  );
  const existingRows = existingRes.ok
    ? ((await existingRes.json()) as Array<{ anime_id: number; status?: string | null }>)
    : [];
  const existingMap = new Map(existingRows.map((r) => [Number(r.anime_id), r.status || null]));

  let imported = 0;
  let already = 0;
  let statusesUpdated = 0;
  const statuses: Record<string, number> = {};
  const nowMs = Date.now();

  const bookmarkPayload = entries.map((e) => {
    statuses[e.status] = (statuses[e.status] || 0) + 1;
    if (existingMap.has(e.animeId)) {
      already += 1;
      if (existingMap.get(e.animeId) !== e.status) statusesUpdated += 1;
    } else {
      imported += 1;
    }
    return {
      user_id: user.id,
      anime_id: e.animeId,
      title: e.title,
      image: e.image,
      added_at: nowMs,
      status: e.status,
      total_episodes: e.totalEpisodes || null,
    };
  });

  // Upsert bookmarks in chunks of 200
  for (let i = 0; i < bookmarkPayload.length; i += 200) {
    const chunk = bookmarkPayload.slice(i, i + 200);
    await supabaseRest(
      ctx.env,
      '/rest/v1/bookmarks?on_conflict=user_id,anime_id',
      {
        method: 'POST',
        userToken: user.token,
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: chunk,
      },
    );
  }

  // Synthesize watch_history rows for watched progress (bounded to protect Workers CPU/subrequest limits)
  const watchRows: Array<Record<string, unknown>> = [];
  let limited = false;
  for (const e of entries) {
    if (e.progress <= 0) continue;
    const cap = Math.min(e.progress, 2000);
    for (let ep = 1; ep <= cap; ep += 1) {
      if (watchRows.length >= MAX_SYNTHETIC_WATCH_ROWS) {
        limited = true;
        break;
      }
      watchRows.push({
        user_id: user.id,
        anime_id: e.animeId,
        anime_title: e.title,
        anime_image: e.image,
        episode_number: ep,
        progress: FULL_EPISODE_SECONDS,
        duration: FULL_EPISODE_SECONDS,
        timestamp: nowMs,
      });
    }
    if (limited) break;
  }

  for (let i = 0; i < watchRows.length; i += 500) {
    await supabaseRest(
      ctx.env,
      '/rest/v1/watch_history?on_conflict=user_id,anime_id,episode_number',
      {
        method: 'POST',
        userToken: user.token,
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: watchRows.slice(i, i + 500),
      },
    );
  }

  // Import anime-level scores into episode 1 rating when score > 0
  const scoreRows = entries
    .filter((e) => e.score >= 1 && e.score <= 10)
    .map((e) => ({
      user_id: user.id,
      anime_id: e.animeId,
      episode_number: 1,
      score: e.score,
      created_at: new Date().toISOString(),
    }));

  for (let i = 0; i < scoreRows.length; i += 200) {
    await supabaseRest(
      ctx.env,
      '/rest/v1/episode_ratings?on_conflict=user_id,anime_id,episode_number',
      {
        method: 'POST',
        userToken: user.token,
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: scoreRows.slice(i, i + 200),
      },
    );
  }

  return jsonResponse({
    imported,
    already,
    episodes: watchRows.length,
    scores: scoreRows.length,
    unmapped,
    limited,
    statuses,
    statuses_updated: statusesUpdated,
  });
};


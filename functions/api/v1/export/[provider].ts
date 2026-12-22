// POST /api/v1/export/{provider} — pushes Supabase bookmarks, watch progress,
// and average ratings to connected MAL or AniList account within CF Workers limits.

import { errorResponse, jsonResponse, type CFHandler } from '../../../_lib/types';
import { requireAuthUser, supabaseRest } from '../../../_lib/supabase';
import { fetchAniListBatchMeta } from '../../../_lib/anilist';
import {
  loadSyncTokens,
  refreshProviderToken,
  updateAniListEntry,
  updateMALListEntry,
  type SyncProvider,
} from '../../../_lib/syncTokens';

const MAX_EXPORTS_PER_CALL = 25;
const TIME_BUDGET_MS = 20_000;

function statusForMal(status: string): string {
  switch (status.toUpperCase()) {
    case 'COMPLETED':
      return 'completed';
    case 'PAUSED':
      return 'on_hold';
    case 'DROPPED':
      return 'dropped';
    case 'PLANNING':
      return 'plan_to_watch';
    default:
      return 'watching';
  }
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

  const [bmRes, whRes, rtRes] = await Promise.all([
    supabaseRest(
      ctx.env,
      `/rest/v1/bookmarks?select=anime_id,status,total_episodes&user_id=eq.${encodeURIComponent(user.id)}&limit=500`,
      { userToken: user.token },
    ),
    supabaseRest(
      ctx.env,
      `/rest/v1/watch_history?select=anime_id,episode_number&user_id=eq.${encodeURIComponent(user.id)}&limit=5000`,
      { userToken: user.token },
    ),
    supabaseRest(
      ctx.env,
      `/rest/v1/episode_ratings?select=anime_id,score&user_id=eq.${encodeURIComponent(user.id)}&limit=2000`,
      { userToken: user.token },
    ),
  ]);

  const bookmarks = bmRes.ok
    ? ((await bmRes.json()) as Array<{
        anime_id: number;
        status?: string | null;
        total_episodes?: number | null;
      }>)
    : [];
  const watchRows = whRes.ok
    ? ((await whRes.json()) as Array<{ anime_id: number; episode_number: number }>)
    : [];
  const ratingRows = rtRes.ok
    ? ((await rtRes.json()) as Array<{ anime_id: number; score: number }>)
    : [];

  if (!bookmarks.length) {
    return jsonResponse({
      exported: 0,
      scores: 0,
      skipped: 0,
      failed: 0,
      limited: false,
      statuses: {},
    });
  }

  // Max watched episode per anime
  const maxEpByAnime = new Map<number, number>();
  for (const row of watchRows) {
    const id = Number(row.anime_id);
    const ep = Math.floor(Number(row.episode_number || 0));
    if (ep > (maxEpByAnime.get(id) || 0)) {
      maxEpByAnime.set(id, ep);
    }
  }

  // Average score per anime
  const scoreAgg = new Map<number, { sum: number; count: number }>();
  for (const row of ratingRows) {
    const id = Number(row.anime_id);
    const s = Number(row.score);
    if (s >= 1 && s <= 10) {
      const cur = scoreAgg.get(id) || { sum: 0, count: 0 };
      cur.sum += s;
      cur.count += 1;
      scoreAgg.set(id, cur);
    }
  }

  const animeIds = bookmarks.map((b) => Number(b.anime_id)).filter((n) => n > 0);
  const metaMap =
    provider === 'mal' ? await fetchAniListBatchMeta(animeIds) : new Map();

  const startedAt = Date.now();
  let exported = 0;
  let scores = 0;
  let skipped = 0;
  let failed = 0;
  let limited = false;
  const statuses: Record<string, number> = {};

  for (const bm of bookmarks) {
    if (exported >= MAX_EXPORTS_PER_CALL || Date.now() - startedAt > TIME_BUDGET_MS) {
      limited = true;
      break;
    }

    const animeId = Number(bm.anime_id);
    if (!animeId) continue;

    const progress = maxEpByAnime.get(animeId) || 0;
    const total = Number(bm.total_episodes || 0);
    const status = (
      bm.status ||
      (total > 0 && progress >= total
        ? 'COMPLETED'
        : progress > 0
          ? 'CURRENT'
          : 'PLANNING')
    ).toUpperCase();

    const agg = scoreAgg.get(animeId);
    const avgScore = agg && agg.count > 0 ? Math.round((agg.sum / agg.count) * 10) / 10 : undefined;

    try {
      if (provider === 'mal') {
        const malId = metaMap.get(animeId)?.malId || 0;
        if (!malId) {
          skipped += 1;
          continue;
        }
        await updateMALListEntry(token.access_token, malId, {
          status: statusForMal(status),
          num_watched_episodes: progress,
          ...(avgScore ? { score: Math.round(avgScore) } : {}),
        });
      } else {
        await updateAniListEntry(token.access_token, animeId, {
          status,
          progress,
          ...(avgScore ? { score: avgScore } : {}),
        });
      }
      exported += 1;
      if (avgScore) scores += 1;
      statuses[status] = (statuses[status] || 0) + 1;
    } catch {
      failed += 1;
    }
  }

  return jsonResponse({
    exported,
    scores,
    skipped,
    failed,
    limited,
    statuses,
  });
};


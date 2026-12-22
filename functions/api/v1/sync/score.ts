// PUT /api/v1/sync/score — pushes average anime rating (1-10) to MAL or AniList.

import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  type CFHandler,
} from '../../../_lib/types';
import { requireAuthUser } from '../../../_lib/supabase';
import { anilistToMalId } from '../../../_lib/anilist';
import {
  loadSyncTokens,
  refreshProviderToken,
  updateAniListEntry,
  updateMALListEntry,
  type SyncProvider,
} from '../../../_lib/syncTokens';

export const onRequestPut: CFHandler = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const body = await readJsonBody<{
    provider?: string;
    animeId?: number;
    score?: number;
  }>(ctx.request);

  const provider = body?.provider;
  const animeId = Math.floor(Number(body?.animeId) || 0);
  const score = Number(body?.score);

  if (provider !== 'mal' && provider !== 'anilist') {
    return errorResponse('unknown sync provider', 400);
  }
  if (animeId <= 0 || !Number.isFinite(score) || score < 1 || score > 10) {
    return errorResponse('animeId and score (1-10) are required', 400);
  }

  const tokens = await loadSyncTokens(ctx.env, user.id, user.token);
  const rawToken = tokens[provider as SyncProvider];
  if (!rawToken?.access_token) {
    return errorResponse('provider not connected', 404);
  }

  let token;
  try {
    token = await refreshProviderToken(
      ctx.env,
      user.id,
      provider,
      rawToken,
      user.token,
    );
  } catch (err) {
    return errorResponse(`sync session expired: ${(err as Error).message}`, 401);
  }

  try {
    if (provider === 'mal') {
      const malId = await anilistToMalId(animeId);
      if (!malId) return errorResponse('could not map anime to MAL', 404);
      await updateMALListEntry(token.access_token, malId, {
        score: Math.round(score),
      });
    } else {
      await updateAniListEntry(token.access_token, animeId, {
        score: Math.round(score * 10) / 10,
      });
    }
    return jsonResponse({ synced: true, provider, score });
  } catch (err) {
    return errorResponse(`score update failed: ${(err as Error).message}`, 502);
  }
};


// POST /api/v1/sync/update — pushes watch progress to a connected provider (MAL / AniList).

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

export const onRequestPost: CFHandler = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const body = await readJsonBody<{
    provider?: string;
    animeId?: number;
    episode?: number;
    progress?: number;
    status?: string;
  }>(ctx.request);

  const provider = body?.provider;
  const animeId = Math.floor(Number(body?.animeId) || 0);
  const episode = Math.floor(Number(body?.episode) || 0);
  const progress = Math.floor(Number(body?.progress) || 0);

  if (provider !== 'mal' && provider !== 'anilist') {
    return errorResponse('unknown sync provider', 400);
  }
  if (animeId <= 0 || episode <= 0) {
    return errorResponse('animeId and episode are required', 400);
  }
  if (progress <= 0) {
    return errorResponse('episode not watched', 400);
  }

  const tokens = await loadSyncTokens(ctx.env, user.id, user.token);
  const rawToken = tokens[provider as SyncProvider];
  if (!rawToken?.access_token) {
    return errorResponse('provider not connected, reconnect from Settings', 404);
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
    return errorResponse(
      `sync session expired, reconnect from Settings (${(err as Error).message})`,
      401,
    );
  }

  try {
    if (provider === 'mal') {
      const malId = await anilistToMalId(animeId);
      if (!malId) return errorResponse('could not map anime to MAL', 404);
      await updateMALListEntry(token.access_token, malId, {
        status: 'watching',
        num_watched_episodes: episode,
      });
    } else {
      await updateAniListEntry(token.access_token, animeId, {
        status: 'CURRENT',
        progress: episode,
      });
    }
    return jsonResponse({ synced: true, provider, episode });
  } catch (err) {
    return errorResponse(
      `progress update failed: ${(err as Error).message}`,
      502,
    );
  }
};


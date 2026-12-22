// DELETE /api/v1/sync/{provider} — disconnects MAL or AniList for the signed-in user.

import { errorResponse, jsonResponse, type CFHandler } from '../../../../_lib/types';
import { requireAuthUser } from '../../../../_lib/supabase';
import {
  loadSyncTokens,
  storeSyncTokens,
  type SyncProvider,
} from '../../../../_lib/syncTokens';

export const onRequestDelete: CFHandler<{ provider: string }> = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const provider = ctx.params.provider;
  if (provider !== 'mal' && provider !== 'anilist') {
    return errorResponse('unknown sync provider', 400);
  }

  try {
    const tokens = await loadSyncTokens(ctx.env, user.id, user.token);
    delete tokens[provider as SyncProvider];
    await storeSyncTokens(ctx.env, user.id, tokens, user.token);
    return jsonResponse({ disconnected: true });
  } catch {
    return errorResponse('could not disconnect', 502);
  }
};


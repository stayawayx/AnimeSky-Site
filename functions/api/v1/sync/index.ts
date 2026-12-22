// GET /api/v1/sync — reports configured/connected status for MAL & AniList.

import { errorResponse, jsonResponse, type CFHandler } from '../../../_lib/types';
import { requireAuthUser } from '../../../_lib/supabase';
import {
  isProviderConfigured,
  loadSyncTokens,
  type SyncProvider,
} from '../../../_lib/syncTokens';

export const onRequestGet: CFHandler = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  try {
    const tokens = await loadSyncTokens(ctx.env, user.id, user.token);
    const statusOf = (provider: SyncProvider) => {
      const tok = tokens[provider];
      const connected = Boolean(tok?.access_token);
      return {
        configured: isProviderConfigured(ctx.env, provider),
        connected,
        username: connected ? tok?.username || '' : '',
        expires_at: connected ? Number(tok?.expires_at || 0) : 0,
      };
    };

    return jsonResponse({
      mal: statusOf('mal'),
      anilist: statusOf('anilist'),
    });
  } catch {
    return errorResponse('failed to read sync state', 502);
  }
};


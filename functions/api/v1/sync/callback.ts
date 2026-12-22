// POST /api/v1/sync/callback — verifies stateless signed OAuth state, exchanges
// code for tokens, and stores them in Supabase user_settings.

import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  type CFHandler,
} from '../../../_lib/types';
import { requireAuthUser } from '../../../_lib/supabase';
import {
  exchangeAniListCode,
  exchangeMALCode,
  isProviderConfigured,
  resolveRedirectUrl,
  saveSyncToken,
  verifyOAuthState,
} from '../../../_lib/syncTokens';

export const onRequestPost: CFHandler = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const body = await readJsonBody<{ code?: string; state?: string }>(ctx.request);
  if (!body?.code || !body?.state) {
    return errorResponse('code and state are required', 400);
  }

  const pending = await verifyOAuthState(ctx.env, body.state);
  if (!pending || pending.u !== user.id) {
    return errorResponse('invalid or expired OAuth state, start over', 400);
  }

  const provider = pending.p;
  if (!isProviderConfigured(ctx.env, provider)) {
    return errorResponse(`${provider} sync is not configured on this server`, 501);
  }

  const redirectUri = resolveRedirectUrl(ctx.request, ctx.env);
  try {
    const token =
      provider === 'mal'
        ? await exchangeMALCode(ctx.env, redirectUri, body.code, pending.v)
        : await exchangeAniListCode(ctx.env, redirectUri, body.code, pending.v);

    await saveSyncToken(ctx.env, user.id, provider, token, user.token);
    return jsonResponse({
      connected: true,
      provider,
      username: token.username,
    });
  } catch (err) {
    return errorResponse(
      `${provider.toUpperCase()} authorization failed: ${(err as Error).message}`,
      502,
    );
  }
};


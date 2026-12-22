// GET /api/v1/sync/{provider}/authorize — builds PKCE + HMAC-signed OAuth URL.

import { errorResponse, jsonResponse, type CFHandler } from '../../../../_lib/types';
import { requireAuthUser } from '../../../../_lib/supabase';
import {
  isProviderConfigured,
  pkceS256,
  randomOAuthString,
  resolveRedirectUrl,
  signOAuthState,
} from '../../../../_lib/syncTokens';

export const onRequestGet: CFHandler<{ provider: string }> = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const provider = ctx.params.provider;
  if (!isProviderConfigured(ctx.env, provider)) {
    return errorResponse(`${provider} sync is not configured on this server`, 501);
  }

  const redirectUri = resolveRedirectUrl(ctx.request, ctx.env);
  const verifier = randomOAuthString(43);

  let state: string;
  try {
    state = await signOAuthState(ctx.env, {
      u: user.id,
      p: provider,
      v: verifier,
    });
  } catch {
    return errorResponse('OAUTH_STATE_SECRET is not configured on this server', 501);
  }

  if (provider === 'mal') {
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: ctx.env.MAL_CLIENT_ID || '',
      code_challenge: verifier,
      code_challenge_method: 'plain',
      state,
      redirect_uri: redirectUri,
    });
    return jsonResponse({
      url: `https://myanimelist.net/v1/oauth2/authorize?${q.toString()}`,
    });
  }

  const challenge = await pkceS256(verifier);
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: ctx.env.ANILIST_CLIENT_ID || '',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    redirect_uri: redirectUri,
  });
  return jsonResponse({
    url: `https://anilist.co/api/v2/oauth/authorize?${q.toString()}`,
  });
};


// Stateless OAuth state signing (HMAC-SHA256 via WebCrypto) + MAL/AniList
// token storage, refresh, progress & score sync helpers for Cloudflare Pages Functions.

import type { Env } from './types';
import { supabaseRest } from './supabase';
import { queryAniList } from './anilist';

export type SyncProvider = 'mal' | 'anilist';

export interface SyncProviderToken {
  access_token: string;
  refresh_token?: string;
  expires_at: number; // unix seconds; 0 = unknown
  username: string;
}

export type SyncTokenSet = Partial<Record<SyncProvider, SyncProviderToken>>;

const SYNC_TOKEN_KEY = 'sync_tokens';
const OAUTH_STATE_TTL_SEC = 600; // 10 minutes

export function isProviderConfigured(env: Env, provider: string): provider is SyncProvider {
  if (provider === 'mal') return Boolean(env.MAL_CLIENT_ID);
  if (provider === 'anilist') return Boolean(env.ANILIST_CLIENT_ID && env.ANILIST_CLIENT_SECRET);
  return false;
}

export function resolveRedirectUrl(request: Request, env: Env): string {
  if (env.OAUTH_REDIRECT_URL) return env.OAUTH_REDIRECT_URL;
  const origin = new URL(request.url).origin;
  return `${origin}/sync/callback`;
}

function getStateSecret(env: Env): string {
  return (
    env.OAUTH_STATE_SECRET ||
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.ANILIST_CLIENT_SECRET ||
    env.MAL_CLIENT_SECRET ||
    ''
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function randomOAuthString(length = 43): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = new Uint8Array(length * 2);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length && out.length < length; i += 1) {
    if (bytes[i] < 248) {
      out += alphabet[bytes[i] % alphabet.length];
    }
  }
  return out;
}

export async function pkceS256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return toBase64Url(new Uint8Array(digest));
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return toBase64Url(new Uint8Array(sig));
}

export interface SignedOAuthState {
  u: string; // userId
  p: SyncProvider; // provider
  v: string; // PKCE verifier
  exp: number; // unix seconds
}

/**
 * Stateless signed OAuth state token so Cloudflare Workers need no in-memory
 * handshake map across edge isolates.
 */
export async function signOAuthState(
  env: Env,
  payload: Omit<SignedOAuthState, 'exp'>,
): Promise<string> {
  const secret = getStateSecret(env);
  if (!secret) throw new Error('OAUTH_STATE_SECRET is not configured');
  const full: SignedOAuthState = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + OAUTH_STATE_TTL_SEC,
  };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(full)));
  const sig = await hmacSign(secret, encoded);
  return `${encoded}.${sig}`;
}

export async function verifyOAuthState(
  env: Env,
  state: string,
): Promise<SignedOAuthState | null> {
  const secret = getStateSecret(env);
  if (!secret || !state || !state.includes('.')) return null;
  const [encoded, sig] = state.split('.', 2);
  if (!encoded || !sig) return null;
  const expected = await hmacSign(secret, encoded);
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  }
  if (diff !== 0) return null;
  try {
    const parsed = JSON.parse(
      new TextDecoder().decode(fromBase64Url(encoded)),
    ) as SignedOAuthState;
    if (!parsed?.u || !parsed?.p || !parsed?.v) return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function loadSyncTokens(
  env: Env,
  userId: string,
  userToken?: string,
): Promise<SyncTokenSet> {
  const res = await supabaseRest(
    env,
    `/rest/v1/user_settings?select=value&user_id=eq.${encodeURIComponent(userId)}&key=eq.${SYNC_TOKEN_KEY}&limit=1`,
    { userToken },
  );
  if (!res.ok) return {};
  const rows = (await res.json()) as Array<{ value?: SyncTokenSet | string }>;
  const raw = rows?.[0]?.value;
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as SyncTokenSet;
    } catch {
      return {};
    }
  }
  return raw;
}

export async function storeSyncTokens(
  env: Env,
  userId: string,
  tokens: SyncTokenSet,
  userToken?: string,
): Promise<void> {
  const res = await supabaseRest(
    env,
    '/rest/v1/user_settings?on_conflict=user_id,key',
    {
      method: 'POST',
      userToken,
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: [
        {
          user_id: userId,
          key: SYNC_TOKEN_KEY,
          value: tokens,
          updated_at: new Date().toISOString(),
        },
      ],
    },
  );
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Failed to store sync tokens (${res.status}): ${txt}`);
  }
}

export async function saveSyncToken(
  env: Env,
  userId: string,
  provider: SyncProvider,
  token: SyncProviderToken,
  userToken?: string,
): Promise<void> {
  const tokens = await loadSyncTokens(env, userId, userToken);
  tokens[provider] = token;
  await storeSyncTokens(env, userId, tokens, userToken);
}

export async function exchangeMALCode(
  env: Env,
  redirectUrl: string,
  code: string,
  verifier: string,
): Promise<SyncProviderToken> {
  const form = new URLSearchParams();
  form.set('client_id', env.MAL_CLIENT_ID || '');
  if (env.MAL_CLIENT_SECRET) form.set('client_secret', env.MAL_CLIENT_SECRET);
  form.set('grant_type', 'authorization_code');
  form.set('code', code);
  form.set('code_verifier', verifier);
  form.set('redirect_uri', redirectUrl);

  const res = await fetch('https://myanimelist.net/v1/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  if (!res.ok) {
    throw new Error(`MAL token exchange failed (${res.status})`);
  }
  const tok = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
  const meRes = await fetch('https://api.myanimelist.net/v2/users/@me?fields=name', {
    headers: { Authorization: `Bearer ${tok.access_token}` },
  });
  const me = meRes.ok ? ((await meRes.json()) as { name?: string }) : {};
  return {
    access_token: tok.access_token,
    refresh_token: tok.refresh_token || '',
    expires_at: tok.expires_in ? Math.floor(Date.now() / 1000) + tok.expires_in : 0,
    username: me.name || 'MAL User',
  };
}

export async function exchangeAniListCode(
  env: Env,
  redirectUrl: string,
  code: string,
  verifier: string,
): Promise<SyncProviderToken> {
  const res = await fetch('https://anilist.co/api/v2/oauth/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: env.ANILIST_CLIENT_ID || '',
      client_secret: env.ANILIST_CLIENT_SECRET || '',
      redirect_uri: redirectUrl,
      code,
      code_verifier: verifier,
    }),
  });
  if (!res.ok) {
    throw new Error(`AniList token exchange failed (${res.status})`);
  }
  const tok = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
  const viewer = await queryAniList<{ Viewer?: { name?: string } }>(
    `query { Viewer { name } }`,
    {},
    tok.access_token,
  );
  return {
    access_token: tok.access_token,
    refresh_token: tok.refresh_token || '',
    expires_at: tok.expires_in ? Math.floor(Date.now() / 1000) + tok.expires_in : 0,
    username: viewer?.Viewer?.name || 'AniList User',
  };
}

export async function refreshProviderToken(
  env: Env,
  userId: string,
  provider: SyncProvider,
  token: SyncProviderToken,
  userToken?: string,
): Promise<SyncProviderToken> {
  if (!token.expires_at || Math.floor(Date.now() / 1000) < token.expires_at - 300) {
    return token;
  }
  if (!token.refresh_token) return token;

  if (provider === 'mal') {
    const form = new URLSearchParams();
    form.set('client_id', env.MAL_CLIENT_ID || '');
    if (env.MAL_CLIENT_SECRET) form.set('client_secret', env.MAL_CLIENT_SECRET);
    form.set('grant_type', 'refresh_token');
    form.set('refresh_token', token.refresh_token);

    const res = await fetch('https://myanimelist.net/v1/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!res.ok) throw new Error(`MAL token refresh failed (${res.status})`);
    const next = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };
    const updated: SyncProviderToken = {
      access_token: next.access_token,
      refresh_token: next.refresh_token || token.refresh_token,
      expires_at: next.expires_in ? Math.floor(Date.now() / 1000) + next.expires_in : 0,
      username: token.username,
    };
    await saveSyncToken(env, userId, provider, updated, userToken).catch(() => {});
    return updated;
  }

  // AniList tokens are long-lived (1 year); refresh if refresh_token exists
  const res = await fetch('https://anilist.co/api/v2/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: env.ANILIST_CLIENT_ID || '',
      client_secret: env.ANILIST_CLIENT_SECRET || '',
      refresh_token: token.refresh_token,
    }),
  });
  if (!res.ok) throw new Error(`AniList token refresh failed (${res.status})`);
  const next = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
  const updated: SyncProviderToken = {
    access_token: next.access_token,
    refresh_token: next.refresh_token || token.refresh_token,
    expires_at: next.expires_in ? Math.floor(Date.now() / 1000) + next.expires_in : 0,
    username: token.username,
  };
  await saveSyncToken(env, userId, provider, updated, userToken).catch(() => {});
  return updated;
}

export async function updateMALListEntry(
  accessToken: string,
  malId: number,
  fields: { status?: string; num_watched_episodes?: number; score?: number },
): Promise<void> {
  const form = new URLSearchParams();
  if (fields.status) form.set('status', fields.status);
  if (fields.num_watched_episodes !== undefined) {
    form.set('num_watched_episodes', String(fields.num_watched_episodes));
  }
  if (fields.score !== undefined && fields.score >= 1 && fields.score <= 10) {
    form.set('score', String(Math.round(fields.score)));
  }
  const res = await fetch(
    `https://api.myanimelist.net/v2/anime/${malId}/my_list_status`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    },
  );
  if (!res.ok) {
    throw new Error(`MAL list update failed (${res.status})`);
  }
}

export async function updateAniListEntry(
  accessToken: string,
  mediaId: number,
  fields: { status?: string; progress?: number; score?: number },
): Promise<void> {
  const mutation = `
    mutation ($mediaId: Int, $status: MediaListStatus, $progress: Int, $score: Float) {
      SaveMediaListEntry(mediaId: $mediaId, status: $status, progress: $progress, score: $score) {
        id
        progress
        status
        score
      }
    }
  `;
  const variables: Record<string, unknown> = { mediaId };
  if (fields.status) variables.status = fields.status;
  if (fields.progress !== undefined) variables.progress = fields.progress;
  if (fields.score !== undefined && fields.score >= 1 && fields.score <= 10) {
    variables.score = fields.score;
  }
  await queryAniList(mutation, variables, accessToken);
}


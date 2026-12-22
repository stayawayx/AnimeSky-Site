// Server-side Supabase JWT verification and PostgREST helper for Cloudflare Pages Functions.

import type { Env } from './types';

export function resolveSupabaseConfig(env: Env): {
  url: string;
  anonKey: string;
  serviceKey: string;
} {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '';
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
  return { url, anonKey, serviceKey };
}

export interface AuthUser {
  id: string;
  email?: string;
  token: string;
}

/**
 * Verifies the incoming `Authorization: Bearer <jwt>` against Supabase Auth
 * (`/auth/v1/user`). Works across HS256 / ES256 / RS256 without local JWKS state.
 */
export async function requireAuthUser(
  request: Request,
  env: Env,
): Promise<AuthUser | null> {
  const authHeader = request.headers.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = match?.[1]?.trim();
  if (!token) return null;

  const { url, anonKey, serviceKey } = resolveSupabaseConfig(env);
  if (!url || (!anonKey && !serviceKey)) return null;

  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: anonKey || serviceKey,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: string; email?: string };
    if (!data?.id) return null;
    return { id: data.id, email: data.email, token };
  } catch {
    return null;
  }
}

/**
 * Executes a PostgREST call against Supabase using the service-role key when
 * configured, or the caller's verified JWT (RLS-scoped) as a fallback.
 */
export async function supabaseRest(
  env: Env,
  path: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    userToken?: string;
  } = {},
): Promise<Response> {
  const { url, anonKey, serviceKey } = resolveSupabaseConfig(env);
  if (!url) {
    throw new Error('Supabase URL is not configured');
  }
  const apiKey = serviceKey || anonKey;
  const bearer = serviceKey || options.userToken || anonKey;
  if (!apiKey || !bearer) {
    throw new Error('Supabase credentials are not configured');
  }

  const headers: Record<string, string> = {
    apikey: apiKey,
    Authorization: `Bearer ${bearer}`,
    Accept: 'application/json',
    ...(options.headers ?? {}),
  };

  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }

  return fetch(`${url}${path}`, {
    method: options.method || 'GET',
    headers,
    body,
  });
}


// POST /api/v1/anime/{id}/episode/{episode}/rating — upserts a 1-10 episode score.

import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  type CFHandler,
} from '../../../../../../_lib/types';
import { requireAuthUser, supabaseRest } from '../../../../../../_lib/supabase';

export const onRequestPost: CFHandler<{ id: string; episode: string }> = async (
  ctx,
) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const animeId = Number.parseInt(ctx.params.id, 10);
  const episode = Number.parseInt(ctx.params.episode, 10);
  if (!Number.isFinite(animeId) || animeId <= 0) {
    return errorResponse('invalid anime id', 400);
  }
  if (!Number.isFinite(episode) || episode <= 0) {
    return errorResponse('invalid episode number', 400);
  }

  const body = await readJsonBody<{ score?: number }>(ctx.request, 4096);
  const score = Number(body?.score);
  if (!Number.isInteger(score) || score < 1 || score > 10) {
    return errorResponse('score must be between 1 and 10', 400);
  }

  try {
    const res = await supabaseRest(
      ctx.env,
      '/rest/v1/episode_ratings?on_conflict=user_id,anime_id,episode_number',
      {
        method: 'POST',
        userToken: user.token,
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: [
          {
            user_id: user.id,
            anime_id: animeId,
            episode_number: episode,
            score,
            created_at: new Date().toISOString(),
          },
        ],
      },
    );
    if (!res.ok) return errorResponse('failed to save rating', 502);
    return jsonResponse({
      status: 'saved',
      anime_id: animeId,
      episode,
      score,
    });
  } catch {
    return errorResponse('failed to save rating', 502);
  }
};


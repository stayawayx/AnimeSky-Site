// GET /api/v1/anime/{id}/ratings — returns the signed-in user's episode ratings.

import { errorResponse, jsonResponse, type CFHandler } from '../../../../_lib/types';
import { requireAuthUser, supabaseRest } from '../../../../_lib/supabase';

export const onRequestGet: CFHandler<{ id: string }> = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const animeId = Number.parseInt(ctx.params.id, 10);
  if (!Number.isFinite(animeId) || animeId <= 0) {
    return errorResponse('invalid anime id', 400);
  }

  try {
    const res = await supabaseRest(
      ctx.env,
      `/rest/v1/episode_ratings?select=episode_number,score&user_id=eq.${encodeURIComponent(user.id)}&anime_id=eq.${animeId}&order=episode_number.asc`,
      { userToken: user.token },
    );
    if (!res.ok) return errorResponse('failed to fetch ratings', 502);
    const ratings = await res.json();
    return jsonResponse({ ratings: Array.isArray(ratings) ? ratings : [] });
  } catch {
    return errorResponse('failed to fetch ratings', 502);
  }
};


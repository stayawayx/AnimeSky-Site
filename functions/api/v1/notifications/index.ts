// GET /api/v1/notifications — lists the signed-in user's notifications.

import { errorResponse, jsonResponse, type CFHandler } from '../../../_lib/types';
import { requireAuthUser, supabaseRest } from '../../../_lib/supabase';

export const onRequestGet: CFHandler = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  try {
    const res = await supabaseRest(
      ctx.env,
      `/rest/v1/notifications?select=id,type,message,anime_id,read,created_at&user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=50`,
      { userToken: user.token },
    );
    if (!res.ok) return jsonResponse([]);
    const rows = await res.json();
    return jsonResponse(Array.isArray(rows) ? rows : []);
  } catch {
    return jsonResponse([]);
  }
};


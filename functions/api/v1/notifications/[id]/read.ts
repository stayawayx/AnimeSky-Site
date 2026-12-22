// PUT /api/v1/notifications/{id}/read — marks one notification as read.

import { errorResponse, jsonResponse, type CFHandler } from '../../../../_lib/types';
import { requireAuthUser, supabaseRest } from '../../../../_lib/supabase';

export const onRequestPut: CFHandler<{ id: string }> = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  const notifId = ctx.params.id;
  if (!notifId) return errorResponse('notification id required', 400);

  try {
    const res = await supabaseRest(
      ctx.env,
      `/rest/v1/notifications?id=eq.${encodeURIComponent(notifId)}&user_id=eq.${encodeURIComponent(user.id)}`,
      {
        method: 'PATCH',
        userToken: user.token,
        body: { read: true },
      },
    );
    if (!res.ok) return errorResponse('failed to update notification', 502);
    return jsonResponse({ status: 'marked' });
  } catch {
    return errorResponse('failed to update notification', 502);
  }
};


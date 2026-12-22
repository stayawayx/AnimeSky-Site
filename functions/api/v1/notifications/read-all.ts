// PUT /api/v1/notifications/read-all — marks all unread notifications as read.

import { errorResponse, jsonResponse, type CFHandler } from '../../../_lib/types';
import { requireAuthUser, supabaseRest } from '../../../_lib/supabase';

export const onRequestPut: CFHandler = async (ctx) => {
  const user = await requireAuthUser(ctx.request, ctx.env);
  if (!user) return errorResponse('unauthorized', 401);

  try {
    const res = await supabaseRest(
      ctx.env,
      `/rest/v1/notifications?user_id=eq.${encodeURIComponent(user.id)}&read=eq.false`,
      {
        method: 'PATCH',
        userToken: user.token,
        body: { read: true },
      },
    );
    if (!res.ok) return errorResponse('failed to update notifications', 502);
    return jsonResponse({ status: 'all marked' });
  } catch {
    return errorResponse('failed to update notifications', 502);
  }
};


// POST /api/v1/sync/{provider}/callback — provider-specific alias for /api/v1/sync/callback.

import type { CFHandler } from '../../../../_lib/types';
import { onRequestPost as genericCallback } from '../callback';

export const onRequestPost: CFHandler<{ provider: string }> = (ctx) =>
  genericCallback(ctx);


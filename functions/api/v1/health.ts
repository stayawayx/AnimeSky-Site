import { jsonResponse, type CFHandler } from '../../_lib/types';

export const onRequestGet: CFHandler = () => {
  return jsonResponse({
    status: 'ok',
    runtime: 'cloudflare-pages',
    timestamp: new Date().toISOString(),
  });
};


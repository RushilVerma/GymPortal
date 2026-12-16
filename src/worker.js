// Worker entry: serves the API. Files in public/ are served by Workers static assets.
import { onRequestPost } from '../functions/api/sync.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/sync') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    return onRequestPost({ request, env });
  },
};

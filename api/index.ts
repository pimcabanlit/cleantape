// The one Vercel Function. Routing and every route live in server/, outside api/, because Vercel makes
// a separate function of each file in api/ (Vercel docs, Node.js runtime, read Dec 8).
import { route } from '../server/router.js';
import { problem } from '../server/http.js';

export default {
  async fetch(request: Request): Promise<Response> {
    try {
      return await route(request);
    } catch (error) {
      // Never echo an error to the visitor, and log only its class and the path: a message can carry
      // a URL, a query or a key.
      console.error(`api: ${new URL(request.url).pathname} threw ${(error as Error)?.name ?? 'a non-error'}`);
      return problem(500, 'internal', 'Something went wrong on our side. Try again in a minute.');
    }
  },
};

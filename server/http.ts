// Small helpers every route uses, so headers stay the same across the API.

/** A JSON response. API answers are never cached unless a route says so. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  });
}

/** A plain error in the shape every route returns: `{ error: <code>, message: <words a visitor reads> }`. */
export function problem(status: number, error: string, message: string): Response {
  return json({ error, message }, status);
}

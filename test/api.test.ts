// The one API function's router: the health route with and without a database, and the refusals.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import api from '../api/index';
import { route } from '../server/router';
import { testDb } from './db';

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => {
  t = await testDb();
});
afterAll(async () => {
  await t.client.close();
});

const get = (path: string, method = 'GET') => new Request(`https://cleantape.test${path}`, { method });

describe('/api/health', () => {
  it('answers with no database set', async () => {
    const response = await route(get('/api/health'), { db: () => undefined });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = await response.json();
    expect(body).toMatchObject({ ok: true, database: { status: 'unset' } });
    expect(Number.isNaN(Date.parse(body.time))).toBe(false);
  });

  it('pings the database', async () => {
    const response = await route(get('/api/health/'), { db: () => t.db });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, database: { status: 'ok' } });
  });

  it('says 503 and no error text when the database fails', async () => {
    const broken = { execute: () => Promise.reject(new Error('postgres://user:secret@host/db')) };
    const response = await route(get('/api/health'), { db: () => broken as never });
    expect(response.status).toBe(503);
    const text = await response.text();
    expect(text).toContain('"status":"error"');
    expect(text).not.toContain('secret');
  });

  it('refuses other methods', async () => {
    const response = await route(get('/api/health', 'POST'), { db: () => undefined });
    expect(response.status).toBe(405);
  });
});

describe('the API function', () => {
  it('says 404 for an unknown route', async () => {
    const response = await api.fetch(get('/api/nothing'));
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: 'not_found' });
  });
});

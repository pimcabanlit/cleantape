// The migrations apply to a real Postgres and make the tables in docs/data-dictionary.md.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './db';

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => {
  t = await testDb();
});
afterAll(async () => {
  await t.client.close();
});

const doc = readFileSync(new URL('../docs/data-dictionary.md', import.meta.url), 'utf8');
const tablesSection = doc.slice(doc.indexOf('## Tables'), doc.indexOf('## Check and tape states'));
const documented = [...tablesSection.matchAll(/^### `([a-z_]+)`/gm)].map((m) => m[1]!);

/** Column names in a table's section of the data dictionary, including `a`, `b` pairs in one row. */
function documentedColumns(table: string): string[] {
  const start = tablesSection.indexOf(`### \`${table}\``);
  const end = tablesSection.indexOf('\n### ', start + 1);
  const body = tablesSection.slice(start, end === -1 ? undefined : end);
  return [...body.matchAll(/^\| ((?:`[a-z][a-z0-9_]*`(?:, )?)+) \|/gm)].flatMap((m) =>
    [...m[1]!.matchAll(/`([a-z][a-z0-9_]*)`/g)].map((c) => c[1]!),
  );
}

describe('migrations', () => {
  it('make every documented table with every documented column', async () => {
    expect(documented).toEqual(['cg_cache', 'cg_usage', 'usage_counters', 'checks', 'tape_days', 'tape_entries']);
    for (const table of documented) {
      const result = await t.client.query<{ column_name: string }>(
        `select column_name from information_schema.columns where table_schema = 'public' and table_name = $1`,
        [table],
      );
      const columns = result.rows.map((r) => r.column_name).sort();
      expect(columns, table).toEqual(documentedColumns(table).sort());
    }
  });

  it('refuse a label outside the documented ones', async () => {
    const insert = (label: string | null) =>
      t.client.query(
        `insert into checks (mint, answer, source, label, confidence, methodology_version, state)
         values ('So11111111111111111111111111111111111111112', 'activity', 'tape', $1, 'high', 'test', 'complete')`,
        [label],
      );
    await expect(insert('spread')).resolves.toBeDefined();
    await expect(insert(null)).resolves.toBeDefined();
    await expect(insert('scam')).rejects.toThrow();
  });

  it('keep a tape entry tied to its day', async () => {
    await expect(
      t.client.query(`insert into tape_entries (day, mint, trending_rank, pool) values ('2026-12-08', 'm', 1, 'p')`),
    ).rejects.toThrow();
    await t.client.query(`insert into tape_days (day, state) values ('2026-12-08', 'running')`);
    await expect(
      t.client.query(`insert into tape_entries (day, mint, trending_rank, pool) values ('2026-12-08', 'm', 1, 'p')`),
    ).resolves.toBeDefined();
  });
});

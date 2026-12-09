// Pins the validation set's results (docs/validation.md, Results): both answers for every token, as
// `label, confidence`, computed from the recordings through the real module. A change that moves one
// fails here until the table is updated with the new result and its reason (build plan, Phase 3, task 4;
// REVIEW.md rule 3).
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { activityAnswer } from '../server/checks/activity';
import { exitAnswer } from '../server/checks/exit';
import { gatherActivity, gatherExit } from '../server/checks/gather';
import { emptyTables, testDb } from './db';
import { readRecording, recordedModule, recordingFolders } from './recorded';

const FOLDERS: Record<string, string> = {
  '1': 'QAURA-DCgF',
  '2': 'QI-9xtn',
  '3': 'QI-lookalike-6S1K',
  '4': 'QRL-7zob',
  '5': 'FEPE-ECCn',
  '6': 'QUANTONK-12YJ',
  '7': 'ZEREBRO-8x5V',
  '8': 'ACT-GJAF',
  '9': 'JUP-JUPy',
  '10': 'BONK-DezX',
  '11': 'SOL-So11',
  '12': 'JUP-live-JUPy',
};

const doc = readFileSync('docs/validation.md', 'utf8');
const results = doc.slice(doc.indexOf('\n## Results'));
const rows = results
  .split('\n')
  .filter((l) => /^\| \d+ \|/.test(l))
  .map((l) => l.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim()));
const got = (cell: string) => /`([^`]+)`/.exec(cell)?.[1];

describe('the validation results', () => {
  let t: Awaited<ReturnType<typeof testDb>>;
  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    t = await testDb();
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await t.client.close();
  });

  it('lists every token once, with a recording for each', () => {
    expect(rows.map((r) => r[0])).toEqual(Object.keys(FOLDERS));
    expect(recordingFolders()).toEqual(expect.arrayContaining(Object.values(FOLDERS)));
  });

  for (const [n, folder] of Object.entries(FOLDERS)) {
    it(`#${n} ${folder}: both answers match the table`, async () => {
      const row = rows.find((r) => r[0] === n)!;
      const rec = readRecording(folder);
      const now = new Date(rec.recordedAt);
      await emptyTables(t.client);
      const a = activityAnswer(await gatherActivity(recordedModule(folder, t.db, () => now), rec.mint, now));
      await emptyTables(t.client);
      const e = exitAnswer(await gatherExit(recordedModule(folder, t.db, () => now), rec.mint, now));
      const words = (label: string | null) => (label ?? 'no label').replace('_', ' ');
      expect(`${words(a.label)}, ${a.confidence}`, 'activity').toBe(got(row[2]!));
      expect(`${words(e.label)}, ${e.confidence}`, 'exit').toBe(got(row[3]!));
    });
  }

  it('never calls a deep control mostly a few wallets or thin', () => {
    for (const n of ['9', '10', '11', '12']) {
      const row = rows.find((r) => r[0] === n)!;
      expect(got(row[2]!), `#${n} activity`).not.toMatch(/^few wallets/);
      expect(got(row[3]!), `#${n} exit`).not.toMatch(/^thin/);
    }
  });
});

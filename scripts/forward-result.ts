// The forward test's result (docs/forward-test.md), from the locks and the recorded hour candles:
//
//   npx tsx scripts/forward-result.ts
//
// Reads forward-test/<day>.json for the counted days and forward-test/ohlcv/<day>/<mint>.json for each
// token (CoinGecko's pool OHLCV response as received), and writes forward-test/result.json, which the
// pages show. test/forward-result.test.ts fails while that file and this computation differ.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { computeForward } from '../shared/forward-files';

const result = computeForward((path) => (existsSync(path) ? readFileSync(path, 'utf8') : null));
writeFileSync(join('forward-test', 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(`forward-result: ${result.graded} graded of ${result.calls.length} on ${result.daysGraded.join(', ') || 'no day yet'}`);

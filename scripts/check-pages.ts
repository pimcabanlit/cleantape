// The automated page check (build plan, Phase 5, tasks 2 and 3): every page in each of its states, at
// 375px and 1280px, with reduced motion off and on, in Chromium.
//
//   npm run build
//   npx tsx scripts/check-pages.ts [--shots <dir>] [--only <state>,<state>]
//
// It serves the built site with `vite preview` and answers every /api request itself, from the route's own
// views in test/fixtures/views/ and the route's own refusal words, so no request leaves the machine and no
// CoinGecko call or key is involved. Playwright is not a dependency of this repo: the script loads the copy
// installed on the machine and says so if there is none.
//
// Each page in each state must have exactly one h1, no sideways scroll and no console error. Every text
// on it must reach WCAG AA contrast against what is behind it (4.5:1, or 3:1 for large text), and every
// text field's edge 3:1 against what is around it (WCAG 1.4.11), measured against the lightest colour of
// the page's gradient (--dawn), which is the worst case for light text. No paragraph or bulleted item may
// run past about 80 characters a line (the layout guide's 75, with room for the estimate), and no text may
// sit off the type scale (Outfit at 14, 15, 16, 17, 20 or 24px outside the page title, mono at 14 or 15). At 1280px a
// button held down must look different from the same button hovered.
// Tab must land on a control with a visible focus ring, and with reduced motion on, nothing may be moving
// once the page has settled. From the usability guide: at most one filled button in view, no line that
// repeats itself, a wallet check's start and answer shown where the visitor is looking, "Check again"
// wherever a second try could clear a failed check (and only there), and an evidence panel that shows it
// opens. Text inside the tape's bubbles (SVG) is left to the look's own check.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { REFUSAL_MESSAGE } from '../server/caps.js';
import { MESSAGES } from '../server/routes/check.js';
import { WALLET_MESSAGES } from '../server/routes/wallet.js';
import { colour } from '../src/theme/tokens.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Page = any;
type Answer = { status: number; body: unknown } | 'hold';
type Api = (path: string, method: string) => Answer | undefined;
interface Scenario {
  name: string;
  path: string;
  api: Api;
  /** Waits until the state is on the page. */
  ready: (page: Page) => Promise<unknown>;
  /** What a visitor does before the state shows (the wallet form). */
  act?: (page: Page) => Promise<unknown>;
  /** Read-only checks of this state right after it settles (the usability guide): a problem, or null. */
  verify?: (page: Page) => Promise<string | null>;
  /** Checks that click, run last: given the /api paths requested so far. */
  interact?: (page: Page, calls: string[]) => Promise<string | null>;
  /** A built file answered 404, as after a deploy replaced it, and the console errors that are then expected. */
  missing?: { file: string; errors: RegExp };
}

/** How each state is opened: both widths with reduced motion off and on, a phone on its side, and a laptop
 * zoomed to 200% and 400% (WCAG 1.4.4 and 1.4.10: a 1280px window at 200% zoom lays out at 640px, at 400%
 * at 320px). The type is sized in px, so it grows with the browser's zoom but not with its text-size
 * setting alone; that is written down in look-and-feel.md. */
const VARIANTS = [
  { name: '375px', width: 375, height: 900, reduced: false },
  { name: '375px reduced', width: 375, height: 900, reduced: true },
  { name: '1280px', width: 1280, height: 900, reduced: false },
  { name: '1280px reduced', width: 1280, height: 900, reduced: true },
  { name: '844px landscape', width: 844, height: 390, reduced: false },
  { name: '640px (200% zoom)', width: 640, height: 450, reduced: false },
  { name: '320px (400% zoom)', width: 320, height: 225, reduced: false },
];

const PORT = 4183;
const BASE = `http://localhost:${PORT}`;
const VIEWS = join('test', 'fixtures', 'views');
const shotsAt = process.argv.indexOf('--shots');
const SHOTS = shotsAt > 0 ? process.argv[shotsAt + 1] : undefined;
/** `--only a,b` runs only those states, to re-check a fix without the whole run. */
const onlyAt = process.argv.indexOf('--only');
const ONLY = onlyAt > 0 ? new Set(process.argv[onlyAt + 1]!.split(',')) : null;

const view = (name: string) => JSON.parse(readFileSync(join(VIEWS, `${name}.json`), 'utf8'));
const ok = (body: unknown): Answer => ({ status: 200, body });
const problem = (status: number, error: string, message: string): Answer => ({ status, body: { error, message } });

/** Answers a token check from a recording's views, or with the same answer for both. */
function checks(folder: string | null, other?: Answer): Api {
  return (path) => {
    const m = path.match(/^\/api\/check\/[^/]+\/(activity|exit)$/);
    if (!m) return undefined;
    if (other) return other;
    return ok(view(`${folder}-${m[1]}`));
  };
}

const tape = (body: unknown): Api => (path) => (path.startsWith('/api/tape/') ? ok(body) : undefined);
const tapeAnswer = (answer: Answer): Api => (path) => (path.startsWith('/api/tape/') ? answer : undefined);
const wallet = (answer: Answer): Api => (path, method) => (path === '/api/wallet' && method === 'POST' ? answer : undefined);
const nothing: Api = () => undefined;

const JUP = view('JUP-JUPy-activity').mint as string;
const QRL = view('QRL-7zob-activity').mint as string;
const UNKNOWN = 'HXtBm8XZbxaTt41uqaKhwUAa6Z1aPyvJdsZVENiWsetg';
const WALLET = UNKNOWN;
const h1 = (text: string | RegExp) => (page: Page) => page.locator('h1', { hasText: text }).waitFor();
const shown = (text: string) => (page: Page) => page.getByText(text, { exact: false }).first().waitFor();

const failedTape = { ...view('tape-done'), state: 'failed', rows: [], checked: 0 };
const storedWithNotice = (name: string, code: keyof typeof REFUSAL_MESSAGE) => ({
  ...view(name),
  current: false,
  notice: { code, message: REFUSAL_MESSAGE[code] },
});

const enterWallet = async (page: Page) => {
  await page.locator('input').first().fill(WALLET);
  await page.locator('form button[type="submit"]').click();
};

/** The answer's heading, or the reason it couldn't be read, holds the focus and is on screen. */
const arrived = async (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || !el.hasAttribute('data-arrival')) return `focus is on ${el?.tagName.toLowerCase() ?? 'nothing'}, not the answer`;
    const box = el.getBoundingClientRect();
    return box.top >= 0 && box.top < window.innerHeight ? null : `the answer is off screen (top ${Math.round(box.top)}px)`;
  });

/** "Check again" asks again for the failed answers only, and is the state's one filled button. */
const retries = (failed: string[]) => async (page: Page, calls: string[]) => {
  const again = page.getByRole('button', { name: 'Check again' });
  // The press check before this may have clicked it already: wait for the state to come back.
  if (!(await again.waitFor({ timeout: 3000 }).then(() => true, () => false))) return 'no "Check again" on a check a second try could clear';
  const before = calls.length;
  await again.click();
  await page.waitForTimeout(400);
  const asked = calls.slice(before).map((c) => c.split('/').pop()).sort();
  return asked.join() === [...failed].sort().join() ? null : `"Check again" asked for ${asked.join(', ') || 'nothing'}, not ${failed.join(', ')}`;
};

/** No retry where a second try can't help (a cap, a pause, a token not found). */
const noRetry = async (page: Page) =>
  (await page.getByRole('button', { name: 'Check again' }).count()) ? '"Check again" offered where trying again can\'t help' : null;

const SCENARIOS: Scenario[] = [
  { name: 'tape-done', path: '/', api: tape(view('tape-done')), ready: h1('trending tokens') },
  {
    name: 'tape-mostly-thin',
    path: '/',
    api: tape({ ...view('tape-done'), rows: view('tape-done').rows.map((r: any, i: number) => (i < 2 && r.exit ? { ...r, exit: { ...r.exit, label: 'thin' } } : r)) }),
    ready: shown("the label alone doesn't tell them apart"),
  },
  { name: 'tape-running', path: '/', api: tape(view('tape-running')), ready: shown('checked so far') },
  { name: 'tape-past', path: '/tape/2026-12-08', api: tape(view('tape-done')), ready: h1('trending tokens') },
  { name: 'tape-failed', path: '/', api: tape(failedTape), ready: h1('There is no tape for this day') },
  { name: 'tape-loading', path: '/', api: tapeAnswer('hold'), ready: shown('Reading the tape') },
  { name: 'tape-first', path: '/', api: tapeAnswer(problem(404, 'no_tape', 'There is no tape yet.')), ready: h1('Is the trading') },
  { name: 'tape-no-day', path: '/tape/2026-11-01', api: tapeAnswer(problem(404, 'no_tape', 'There is no tape for that day.')), ready: h1('There is no tape for that day') },
  { name: 'tape-down', path: '/', api: tapeAnswer(problem(503, 'failed', "Couldn't read the tape. Try again in a moment.")), ready: h1("Couldn't read the tape") },

  { name: 'token-form', path: '/token', api: nothing, ready: h1('Check a token') },
  {
    name: 'token-JUP',
    path: `/token/${JUP}`,
    api: checks('JUP-JUPy'),
    ready: shown('Evidence and how this is computed'),
    verify: noRetry,
    // The evidence panel shows it opens: a chevron that turns when it does.
    interact: async (page) => {
      const chevron = page.locator('#evidence > summary svg');
      if (!(await chevron.count()) || !(await chevron.isVisible())) return 'the evidence panel has no sign that it opens';
      const turn = () => chevron.evaluate((el: Element) => getComputedStyle(el).transform);
      const shut = await turn();
      await page.locator('#evidence > summary').click();
      await page.waitForTimeout(300);
      return (await turn()) === shut ? "the evidence panel's chevron doesn't turn when it opens" : null;
    },
  },
  { name: 'token-QRL-drained', path: `/token/${QRL}`, api: checks('QRL-7zob'), ready: shown('Evidence and how this is computed') },
  { name: 'token-BONK-beta-empty', path: `/token/${view('BONK-DezX-activity').mint}`, api: checks('BONK-DezX'), ready: shown('Evidence and how this is computed') },
  { name: 'token-SOL-wrapped', path: `/token/${view('SOL-So11-activity').mint}`, api: checks('SOL-So11'), ready: shown('Evidence and how this is computed') },
  { name: 'token-FEPE-no-pool', path: `/token/${view('FEPE-ECCn-activity').mint}`, api: checks('FEPE-ECCn'), ready: shown('Evidence and how this is computed') },
  { name: 'token-loading', path: `/token/${JUP}`, api: checks(null, 'hold'), ready: h1('checking who is trading it') },
  { name: 'token-not-found', path: `/token/${UNKNOWN}`, api: checks(null, problem(404, 'not_found', MESSAGES.not_found)), ready: h1('CoinGecko has no Solana token') },
  { name: 'token-bad-address', path: '/token/not-a-mint', api: nothing, ready: h1("That isn't a Solana mint address") },
  {
    name: 'token-stored-capped',
    path: `/token/${QRL}`,
    api: (path) => {
      const m = path.match(/\/(activity|exit)$/);
      return m && path.startsWith('/api/check/') ? ok(storedWithNotice(`QRL-7zob-${m[1]}`, 'visitor_checks')) : undefined;
    },
    ready: shown(REFUSAL_MESSAGE.visitor_checks),
  },
  { name: 'token-visitor-cap', path: `/token/${JUP}`, api: checks(null, problem(429, 'visitor_checks', REFUSAL_MESSAGE.visitor_checks)), ready: shown(REFUSAL_MESSAGE.visitor_checks), verify: noRetry },
  { name: 'token-busy', path: `/token/${JUP}`, api: checks(null, problem(429, 'per_minute', REFUSAL_MESSAGE.per_minute)), ready: shown(REFUSAL_MESSAGE.per_minute), interact: retries(['activity', 'exit']) },
  { name: 'token-paused-month', path: `/token/${JUP}`, api: checks(null, problem(503, 'per_month', REFUSAL_MESSAGE.per_month)), ready: shown(REFUSAL_MESSAGE.per_month), verify: noRetry },
  { name: 'token-coingecko-down', path: `/token/${JUP}`, api: checks(null, problem(503, 'unreachable', MESSAGES.unreachable)), ready: shown(MESSAGES.unreachable), interact: retries(['activity', 'exit']) },
  {
    name: 'token-one-answer',
    path: `/token/${JUP}`,
    api: (path) =>
      path.endsWith('/activity') ? ok(view('JUP-JUPy-activity')) : path.endsWith('/exit') ? problem(503, 'unreachable', MESSAGES.unreachable) : undefined,
    ready: shown(MESSAGES.unreachable),
    interact: retries(['exit']),
  },

  { name: 'wallet-form', path: '/wallet', api: nothing, ready: h1(/wallet/i) },
  { name: 'wallet-done', path: '/wallet', api: wallet(ok(view('wallet-done'))), act: enterWallet, ready: (p: Page) => p.locator('#wallet-result').waitFor(), verify: arrived },
  { name: 'wallet-partial', path: '/wallet', api: wallet(ok(view('wallet-partial'))), act: enterWallet, ready: (p: Page) => p.locator('#wallet-result').waitFor(), verify: arrived },
  {
    name: 'wallet-loading',
    path: '/wallet',
    api: wallet('hold'),
    act: enterWallet,
    ready: shown('Reading the holdings'),
    // The visitor sees the check start: the button says so and the waiting panel is on screen.
    verify: async (page) => {
      const button = (await page.locator('form button[type="submit"]').textContent())?.trim();
      if (button !== 'Checking…') return `the Check button reads "${button}" while checking`;
      const box = await page.getByText('Reading the holdings').boundingBox();
      const height = page.viewportSize().height;
      return box && box.y < height && box.y + box.height > 0 ? null : `the waiting panel is off screen (top ${Math.round(box?.y ?? -1)}px)`;
    },
  },
  { name: 'wallet-no-tokens', path: '/wallet', api: wallet(problem(404, 'not_found', WALLET_MESSAGES.not_found)), act: enterWallet, ready: shown(WALLET_MESSAGES.not_found), verify: arrived },
  { name: 'wallet-cap', path: '/wallet', api: wallet(problem(429, 'visitor_wallets', REFUSAL_MESSAGE.visitor_wallets)), act: enterWallet, ready: shown("You've used today's wallet checks"), verify: arrived },
  { name: 'wallet-coingecko-down', path: '/wallet', api: wallet(problem(503, 'unreachable', WALLET_MESSAGES.unreachable)), act: enterWallet, ready: shown(WALLET_MESSAGES.unreachable), verify: arrived },

  {
    // A tab opened before a deploy asks for wallet code the new deploy no longer has: the page reloads
    // once by itself, and when the file is still missing the rest of the page keeps working.
    name: 'wallet-connect-missing',
    path: '/wallet',
    api: nothing,
    missing: { file: '**/assets/ConnectWallet-*.js', errors: /dynamically imported module|ConnectFallback|error occurred in/i },
    ready: shown("Connecting a wallet couldn't load"),
    verify: async (page) => {
      const loads = await page.evaluate(() => performance.getEntriesByType('navigation').map((n) => (n as PerformanceNavigationTiming).type));
      return loads.includes('reload') ? null : `the page didn't reload once to get the new files (${loads.join()})`;
    },
  },

  {
    name: 'method',
    path: '/method',
    api: nothing,
    ready: h1(/./),
    // Each scorecard reason stays in its own column: it never runs on under the answers beside it (Dec 13).
    verify: async (page) =>
      page.evaluate(() => {
        for (const li of Array.from(document.querySelectorAll<HTMLElement>('[aria-labelledby="scorecard"] ul[aria-label^="Each token"] > li'))) {
          const why = li.lastElementChild as HTMLElement;
          const label = Array.from(li.querySelectorAll('p')).find((p) => p.textContent === 'Is the activity real?');
          const answer = label?.parentElement;
          if (!answer) return 'a scorecard row has no activity answer';
          const range = document.createRange();
          range.selectNodeContents(why);
          const right = Math.max(...Array.from(range.getClientRects()).map((r) => r.right));
          const side = answer.getBoundingClientRect().left;
          if (side > why.getBoundingClientRect().left + 1 && right > side - 8) return `the reason for ${li.querySelector('h3')?.textContent} runs on under its answers`;
        }
        return null;
      }),
  },
  { name: 'not-found', path: '/no-such-page', api: nothing, ready: h1(/./) },
];

/** Runs in the page (ui-guide usability, Rules 3 and 13): more than one filled button in view, or a line
 * whose parts repeat each other ("The tape for Tue, Dec 8 · Tue, Dec 8"). */
function usability(): string[] {
  const problems: string[] = [];
  const filled = Array.from(document.querySelectorAll('main .MuiButton-contained')).filter((el) => (el as HTMLElement).offsetParent !== null);
  if (filled.length > 1) problems.push(`${filled.length} filled buttons (${filled.map((el) => `"${(el.textContent ?? '').trim()}"`).join(', ')})`);
  for (const el of Array.from(document.querySelectorAll('main p, main span'))) {
    const parts = (el.textContent ?? '').split(' · ').map((t) => t.trim()).filter(Boolean);
    const repeated = parts.some((a, i) => a.length >= 6 && parts.some((b, j) => i !== j && b.includes(a)));
    if (repeated) problems.push(`repeats itself: "${(el.textContent ?? '').trim().slice(0, 60)}"`);
  }
  // A wide panel whose text fills less than 60% of its width reads as half empty (the forward test's panel,
  // Dec 13): lay it out in columns or narrow it.
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('main *'))) {
    const box = el.getBoundingClientRect();
    if (box.width < 700 || getComputedStyle(el).borderRadius === '0px') continue;
    const fill = getComputedStyle(el).backgroundColor;
    if (fill === 'rgba(0, 0, 0, 0)' || fill === 'transparent') continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    let right = box.left;
    for (const r of Array.from(range.getClientRects())) if (r.width > 0) right = Math.max(right, r.right);
    const used = (right - box.left) / box.width;
    if (right > box.left && used < 0.6) problems.push(`a ${Math.round(box.width)}px panel uses ${Math.round(used * 100)}% of its width: "${(el.textContent ?? '').trim().slice(0, 40)}"`);
  }
  // A section's title and opening paragraph that leave most of a wide row empty beside them (the
  // scorecard's head, Dec 13): put the section's figures beside them, as SectionHead does.
  for (const h of Array.from(document.querySelectorAll<HTMLElement>('main h2'))) {
    const p = h.nextElementSibling;
    const row = h.closest('section') ?? h.parentElement;
    if (!p || p.tagName !== 'P' || !row) continue;
    const box = row.getBoundingClientRect();
    if (box.width < 700) continue;
    const top = h.getBoundingClientRect().top;
    const bottom = p.getBoundingClientRect().bottom;
    let right = box.left;
    for (const el of Array.from(row.querySelectorAll<HTMLElement>('*'))) {
      if (el.contains(h)) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.top < bottom && r.bottom > top) right = Math.max(right, r.right);
    }
    const range = document.createRange();
    range.selectNodeContents(p);
    for (const r of Array.from(range.getClientRects())) if (r.width > 0) right = Math.max(right, r.right);
    const used = (right - box.left) / box.width;
    if (used < 0.6) problems.push(`the head of "${(h.textContent ?? '').trim().slice(0, 40)}" uses ${Math.round(used * 100)}% of a ${Math.round(box.width)}px row`);
  }
  return [...new Set(problems)];
}

/** Runs in the page: every text below WCAG AA against what is behind it (see the top of this file). */
function contrastFailures(worstBackground: string): { failures: string[]; checked: number; skipped: number } {
  const parse = (c: string): number[] | null => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number);
    return [p[0]!, p[1]!, p[2]!, p[3] ?? 1];
  };
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1);
  const over = (top: number[], below: number[]) => {
    const a = top[3]!;
    return [0, 1, 2].map((i) => top[i]! * a + below[i]! * (1 - a)).concat(1);
  };
  const lum = (c: number[]) => {
    const [r, g, b] = c.slice(0, 3).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: number[], b: number[]) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };

  // The colour behind an element: its translucent layers from the element outwards over the first opaque
  // one (or the worst background), or null when a picture or gradient of its own is in the way.
  const behindOf = (el: Element): number[] | null => {
    const layers: number[][] = [];
    let base = hex(worstBackground);
    for (let at: Element | null = el; at && at !== document.documentElement; at = at.parentElement) {
      const s = getComputedStyle(at);
      // A state layer (one colour as a gradient over the fill, as the theme draws hover and press) is a
      // colour like any other; any other picture or gradient is left to the eye.
      const solid = s.backgroundImage.match(/^linear-gradient\((rgba?\([^)]*\)), (rgba?\([^)]*\))\)$/);
      if (at !== document.body && s.backgroundImage !== 'none' && !(solid && solid[1] === solid[2])) return null;
      if (solid && solid[1] === solid[2] && at !== document.body) layers.push(parse(solid[1]!)!);
      const bg = parse(s.backgroundColor);
      if (at === document.body) break;
      if (bg && bg[3]! > 0) {
        layers.push(bg);
        if (bg[3] === 1) {
          base = bg;
          layers.pop();
          break;
        }
      }
    }
    return layers.reverse().reduce((below, top) => over(top, below), base);
  };

  const failures: string[] = [];
  let checked = 0;
  let skipped = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!el || seen.has(el) || !node.textContent?.trim() || el.closest('svg')) continue;
    seen.add(el);
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0 || style.visibility === 'hidden' || style.opacity === '0') continue;
    // Hidden from assistive technology, or a disabled control (WCAG 1.4.3 exempts inactive controls).
    if (el.closest('[aria-hidden="true"], [disabled], [aria-disabled="true"]')) continue;

    const behind = behindOf(el);
    if (!behind) {
      skipped++;
      continue;
    }
    checked++;
    const fg = parse(style.color);
    if (!fg) continue;
    const ink = over(fg, behind);
    const size = parseFloat(style.fontSize);
    const bold = Number(style.fontWeight) >= 700;
    const large = size >= 24 || (bold && size >= 18.66);
    const need = large ? 3 : 4.5;
    const got = ratio(ink, behind);
    if (got < need) failures.push(`${got.toFixed(2)}:1 < ${need}:1 "${node.textContent.trim().slice(0, 40)}" (${style.color}, ${size}px)`);
  }

  // A text field's edge is all that shows where it is, so it needs 3:1 against what is around it
  // (WCAG 1.4.11; the colour guide's strong outline). Its fill counts instead when it has no border.
  for (const field of Array.from(document.querySelectorAll<HTMLElement>('input:not([type="hidden"]), textarea'))) {
    const box = field.getBoundingClientRect();
    if (box.width === 0 || box.height === 0 || field.closest('[aria-hidden="true"], [disabled]')) continue;
    const around = field.parentElement ? behindOf(field.parentElement) : null;
    if (!around) continue;
    const s = getComputedStyle(field);
    const fill = over(parse(s.backgroundColor) ?? [0, 0, 0, 0], around);
    const border = parse(s.borderTopColor);
    const edge = s.borderTopStyle !== 'none' && parseFloat(s.borderTopWidth) > 0 && border ? over(border, fill) : fill;
    checked++;
    const got = ratio(edge, around);
    if (got < 3) failures.push(`${got.toFixed(2)}:1 < 3:1 the edge of the field "${field.getAttribute('placeholder') ?? field.id}" (${s.borderTopColor})`);
  }
  return { failures, checked, skipped };
}

/** Runs in the page: running text longer than `limit` characters a line (ui-guide layout, Rule 5: 40 to 60,
 * 75 at most). Paragraphs and bulleted list items only; a line's characters are estimated from its share of
 * the element's width, so only elements with more than one line count. */
function longLines(limit: number): string[] {
  const long: string[] = [];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('p, li'))) {
    if (el.closest('svg, nav')) continue;
    const style = getComputedStyle(el);
    if (el.tagName === 'LI' && (style.display !== 'list-item' || style.listStyleType === 'none')) continue;
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text.length <= limit) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = new Map<number, number>();
    for (const r of Array.from(range.getClientRects())) {
      if (r.width > 0) lines.set(Math.round(r.top / 4), (lines.get(Math.round(r.top / 4)) ?? 0) + r.width);
    }
    const widths = [...lines.values()];
    const total = widths.reduce((a, b) => a + b, 0);
    if (widths.length < 2 || !total) continue;
    const chars = Math.round((Math.max(...widths) / total) * text.length);
    if (chars > limit) long.push(`${chars} characters a line: "${text.slice(0, 40)}"`);
  }
  return long;
}

/** Runs in the page: text off the type scale (look-and-feel.md, Type; ui-guide typography, Rule 2). Outfit
 * at 14, 15, 16, 17, 20 or 24px, any size inside the page title; IBM Plex Mono at 14 or 15px. Figures (Barlow
 * Condensed) and chart text (SVG, scaled with its chart) have their own treatments. */
function offScale(): string[] {
  const sans = new Set([14, 15, 16, 17, 20, 24]);
  const mono = new Set([14, 15]);
  const off = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!el || !node.textContent?.trim() || el.closest('svg, h1')) continue;
    if (el.getBoundingClientRect().width === 0) continue;
    const style = getComputedStyle(el);
    const family = style.fontFamily.split(',')[0]!.replace(/['"]/g, '').trim();
    const size = Math.round(parseFloat(style.fontSize) * 10) / 10;
    const ok = family === 'Outfit' ? sans.has(size) : family === 'IBM Plex Mono' ? mono.has(size) : true;
    if (!ok) off.add(`${family} ${size}px "${node.textContent.trim().slice(0, 30)}"`);
  }
  return [...off];
}

/** Runs in the page: controls smaller than a finger (44px, skipping links inside a sentence) and controls or
 * pictures with no name a screen reader could read. */
function targetsAndNames(minTarget: number): string[] {
  const problems: string[] = [];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [role="button"], [tabindex]'))) {
    let box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0 || el.closest('[aria-hidden="true"]')) continue;
    // A link stretched over its card by an absolutely placed ::after (TapeRows) is as big as the card.
    const after = getComputedStyle(el, '::after');
    if (after.position === 'absolute' && after.content !== 'none' && el.offsetParent) box = el.offsetParent.getBoundingClientRect();
    const name = (el.getAttribute('aria-label') ?? '') + (el.textContent ?? '') + (el.getAttribute('title') ?? '') +
      (el instanceof HTMLInputElement ? (el.labels?.[0]?.textContent ?? '') + (el.placeholder ?? '') : '');
    if (!name.trim() && !el.getAttribute('aria-labelledby')) problems.push(`${el.tagName.toLowerCase()} with no name`);
    const inSentence = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
    if (!inSentence && (box.width < minTarget || box.height < minTarget))
      problems.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 24)}" is ${Math.round(box.width)}×${Math.round(box.height)}px`);
  }
  for (const img of Array.from(document.querySelectorAll('img'))) if (!img.hasAttribute('alt')) problems.push(`img ${img.src.slice(-30)} with no alt`);
  for (const svg of Array.from(document.querySelectorAll('svg'))) {
    if (svg.closest('[aria-hidden="true"]') || svg.getAttribute('aria-hidden') === 'true') continue;
    // A progress bar's drawing is presentational (ARIA: its children are), so the bar's own name covers it.
    const bar = svg.closest('[role="progressbar"]');
    if (bar && (bar.getAttribute('aria-label') || bar.getAttribute('aria-labelledby'))) continue;
    if (!svg.getAttribute('aria-label') && !svg.getAttribute('aria-labelledby') && !svg.querySelector('title')) problems.push('svg with no name and not hidden');
  }
  return problems;
}

function focusVisible(): string | null {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return 'nothing took the focus';
  // The ring is on the control, or on the card it covers (TapeRows draws it with focus-within).
  const ringed = (at: Element) => {
    const s = getComputedStyle(at);
    return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
  };
  let ring = false;
  for (let at: Element | null = el, i = 0; at && i < 4 && !ring; at = at.parentElement, i++) ring = ringed(at);
  return ring ? null : `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}" has no focus ring`;
}

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`vite preview didn't start on ${BASE}. Run npm run build first.`);
}

/** A press must look different from a hover, and show at once (ui-guide interaction, Rule 7): hovers the
 * first enabled button, then holds the mouse down on it and compares the two looks. */
async function pressShows(page: Page): Promise<string | null> {
  const button = page.locator('main button:not([disabled])').first();
  if (!(await button.count()) || !(await button.isVisible())) return null;
  const look = () => button.evaluate((el: Element) => { const s = getComputedStyle(el); return `${s.backgroundColor} ${s.backgroundImage}`; });
  await button.hover();
  await page.waitForTimeout(250);
  const hovered = await look();
  await page.mouse.down();
  const held = await look();
  await page.mouse.up();
  await page.mouse.move(0, 0);
  return hovered === held ? `no pressed state on "${(await button.textContent())?.trim()}"` : null;
}

async function main() {
  let chromium: any;
  try {
    chromium = createRequire(import.meta.url)('playwright').chromium;
  } catch {
    console.error('check-pages: Playwright is not installed on this machine (npm i -g playwright, then npx playwright install chromium).');
    process.exit(1);
  }
  // Its own process group, so stopping it stops vite too and not only npx.
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
  let failed = 0;
  const texts = { checked: 0, skipped: 0 };
  try {
    await waitForServer();
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    for (const scenario of SCENARIOS.filter((x) => !ONLY || ONLY.has(x.name))) {
      for (const { width, height, reduced, name } of VARIANTS) {
        {
          const context = await browser.newContext({
            viewport: { width, height },
            reducedMotion: reduced ? 'reduce' : 'no-preference',
          });
          // tsx keeps function names with a helper the page doesn't have; give it one.
          await context.addInitScript('globalThis.__name = (f) => f');
          const page = await context.newPage();
          const errors: string[] = [];
          const expected = (text: string) => !!scenario.missing && scenario.missing.errors.test(text);
          page.on('console', (m: any) => {
            // A mocked refusal is a 4xx or 5xx answer, which Chromium logs as a failed load: expected here.
            if (m.type() === 'error' && !/^Failed to load resource: the server responded with a status of (4|5)\d\d/.test(m.text()) && !expected(m.text())) errors.push(m.text());
          });
          page.on('pageerror', (e: Error) => {
            if (!expected(e.message)) errors.push(e.message);
          });
          if (scenario.missing) await page.route(scenario.missing.file, (route: any) => route.fulfill({ status: 404, body: '' }));
          const calls: string[] = [];
          await page.route('**/api/**', async (route: any) => {
            const url = new URL(route.request().url());
            calls.push(url.pathname);
            const answer = scenario.api(url.pathname, route.request().method());
            if (answer === 'hold') return; // never answered: the loading state
            if (!answer) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'not_mocked', message: url.pathname }) });
            return route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) });
          });

          const label = `${scenario.name} ${name}`;
          const problems: string[] = [];
          try {
            await page.goto(`${BASE}${scenario.path}`);
            if (scenario.act) await scenario.act(page);
            await scenario.ready(page);
            await page.waitForTimeout(reduced ? 300 : 700);
            if (scenario.verify) {
              const found = await scenario.verify(page);
              if (found) problems.push(`usability: ${found}`);
            }
            const plain = (await page.evaluate(usability)) as string[];
            if (plain.length) problems.push(`usability: ${plain.join('; ')}`);

            const h1s = await page.locator('h1').count();
            if (h1s !== 1) problems.push(`${h1s} h1`);
            if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) problems.push('sideways scroll');
            if (errors.length) problems.push(`console: ${errors[0]}`);
            const contrast = (await page.evaluate(contrastFailures, colour.dawn)) as { failures: string[]; checked: number; skipped: number };
            const low = contrast.failures;
            texts.checked += contrast.checked;
            texts.skipped += contrast.skipped;
            if (low.length) problems.push(`contrast: ${low.slice(0, 3).join('; ')}${low.length > 3 ? ` (+${low.length - 3})` : ''}`);
            const off = (await page.evaluate(offScale)) as string[];
            if (off.length) problems.push(`type scale: ${off.slice(0, 2).join('; ')}${off.length > 2 ? ` (+${off.length - 2})` : ''}`);
            const long = (await page.evaluate(longLines, 80)) as string[];
            if (long.length) problems.push(`line length: ${long.slice(0, 2).join('; ')}${long.length > 2 ? ` (+${long.length - 2})` : ''}`);
            if (width === 375 && !reduced) {
              const small = (await page.evaluate(targetsAndNames, 44)) as string[];
              if (small.length) problems.push(`targets and names: ${[...new Set(small)].slice(0, 4).join('; ')}${small.length > 4 ? ` (+${small.length - 4})` : ''}`);
            }
            if (reduced) {
              const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
              if (moving) problems.push(`${moving} animations running with reduced motion`);
            }
            if (SHOTS && !reduced) await page.screenshot({ path: join(SHOTS, `${scenario.name}-${name.replace(/\W+/g, '-')}.png`), fullPage: true });
            if (width === 1280 && !reduced) {
              const press = await pressShows(page);
              if (press) problems.push(press);
            }
            await page.keyboard.press('Tab');
            const ring = await page.evaluate(focusVisible);
            if (ring) problems.push(ring);
            if (scenario.interact) {
              const found = await scenario.interact(page, calls);
              if (found) problems.push(`usability: ${found}`);
            }
          } catch (e) {
            problems.push(`didn't reach its state: ${(e as Error).message.split('\n')[0]}`);
          }
          if (problems.length) failed++;
          console.log(`${problems.length ? 'FAIL' : 'ok  '} ${label}${problems.length ? `: ${problems.join(' | ')}` : ''}`);
          await context.close();
        }
      }
    }
    await browser.close();
  } finally {
    if (server.pid) process.kill(-server.pid);
  }
  const states = ONLY ? SCENARIOS.filter((x) => ONLY.has(x.name)).length : SCENARIOS.length;
  const total = states * VARIANTS.length;
  console.log(`\ncheck-pages: ${total - failed} of ${total} passed (${states} states × ${VARIANTS.map((v) => v.name).join(', ')})`);
  console.log(`contrast: ${texts.checked} texts measured, ${texts.skipped} on a picture or gradient of their own left to the eye`);
  process.exit(failed ? 1 : 0);
}

await main();

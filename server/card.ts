// The share card: a 1200 × 630 PNG of a token check or a day's tape (look-and-feel.md, Share card), drawn
// with satori (layout to SVG) and resvg (SVG to PNG) from stored answers only. Token names and symbols are
// strangers' text: satori draws them as text, never as markup, and they are cut to CARD_NAME_CHARS.
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import { createElement, type ReactNode } from 'react';
import satori from 'satori';
import type { CheckView } from '../shared/check.js';
import type { TapeView } from '../shared/tape.js';
import {
  activityFinding,
  checkedAt,
  CONFIDENCE_WORDS,
  exitFinding,
  LABELS,
  tokenTitle,
  type Phrase,
} from '../src/check/words.js';
import { dayWords, manilaTime, rowTitle, tapeFinding } from '../src/tape/words.js';
import type { Answer } from '../src/theme/theme.js';
import { colour } from '../src/theme/tokens.js';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
/** A token's name or symbol is cut to this on the card, so a long one can't push the finding off it. */
export const CARD_NAME_CHARS = 24;

const h = createElement;
const PAD_X = 64;
const PAD_TOP = 56;
const PAD_BOTTOM = 44;

let fonts: { name: string; data: Buffer; weight: 400 | 600; style: 'normal' }[] | undefined;
function loadFonts() {
  fonts ??= ([400, 600] as const).map((weight) => ({
    name: 'Outfit',
    data: readFileSync(new URL(`./fonts/outfit-latin-${weight}-normal.woff`, import.meta.url)),
    weight,
    style: 'normal' as const,
  }));
  return fonts;
}

/** One coloured or plain run of the title. */
export interface Run {
  text: string;
  answer: Answer | null;
}

/** What a card says: every string here is drawn as text. */
export interface CardContent {
  kicker: string;
  title: Run[];
  /** One group per question: its pills, each in its answer's colour (or dashed when there's none), and a note. */
  pills: { question: string; items: { words: string; answer: Answer | null }[]; note?: string }[];
}

const cut = (text: string, max = CARD_NAME_CHARS) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const phraseRuns = (p: Phrase): Run[] => [
  ...(p.before ? [{ text: p.before, answer: null }] : []),
  { text: p.key, answer: p.answer },
  ...(p.after ? [{ text: p.after, answer: null }] : []),
];

/** A token check's card: the finding as the page's title, then each answer's pill. */
export function tokenCard(activity: CheckView | undefined, exit: CheckView | undefined, mint: string): CardContent {
  const made = [activity?.madeAt, exit?.madeAt].filter((t): t is string => !!t).sort().at(-1)!;
  const title: Run[] = [{ text: `${cut(tokenTitle([activity, exit], mint))}: `, answer: null }];
  if (activity) title.push(...phraseRuns(activityFinding(activity)));
  if (activity && exit) title.push({ text: ', and ', answer: null });
  if (exit) title.push(...phraseRuns(exitFinding(exit)));
  const pill = (question: string, v: CheckView | undefined) => {
    const label = v?.label ? LABELS[v.label] : undefined;
    return {
      question,
      items: [{ words: label?.words ?? (v ? 'No answer' : 'Not checked'), answer: label?.answer ?? null }],
      note: v ? CONFIDENCE_WORDS[v.confidence] : undefined,
    };
  };
  return {
    kicker: `Token check · ${checkedAt(made, 'UTC')} UTC`,
    title,
    pills: [pill('Who is trading it', activity), pill('Could the big holders get out', exit)],
  };
}

/** A day's tape card: the two-sided finding, then how the day's tokens came out on each question. */
export function tapeCard(tape: TapeView): CardContent {
  const f = tapeFinding(tape);
  const long = rowTitleRe(tape);
  const title: Run[] = [{ text: f.lead, answer: null }, ...phraseRuns(f), ...(f.exit ? phraseRuns(f.exit) : [])].map((r) => ({
    ...r,
    text: r.text.replace(long, (m) => cut(m)),
  }));
  // Each label's count as its own pill in its own colour: a colour keeps one meaning (look-and-feel.md, Rules 3).
  const tally = (answer: 'activity' | 'exit', order: string[]) => {
    const items = order
      .map((label) => ({ label, n: tape.rows.filter((r) => r[answer]?.label === label).length }))
      .filter(({ n }) => n > 0)
      .map(({ label, n }) => ({ words: `${n} ${LABELS[label]!.words.toLowerCase()}`, answer: LABELS[label]!.answer }));
    return items.length ? items : [{ words: 'None answered', answer: null }];
  };
  return {
    kicker: `Trending Solana tokens · ${dayWords(tape.day)} · checked at ${manilaTime(tape.finishedAt ?? tape.startedAt)} Manila time`,
    title,
    pills: [
      { question: 'Who is trading them', items: tally('activity', ['few_wallets', 'mixed', 'spread']) },
      { question: 'Could the big holders get out', items: tally('exit', ['thin', 'tight', 'deep']) },
    ],
  };
}

/** Matches any row's title, so a long symbol named in the finding is cut like the others. */
function rowTitleRe(tape: TapeView): RegExp {
  const titles = tape.rows.map(rowTitle).filter((t) => t.length > CARD_NAME_CHARS);
  return titles.length ? new RegExp(titles.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : /$^/;
}

function words(runs: Run[]): ReactNode[] {
  // Satori lays out flex items, not inline text: each word is an item, so the title wraps like a sentence.
  const out: ReactNode[] = [];
  runs.forEach((run, i) =>
    run.text.split(/(?<= )/).forEach((word, j) => {
      if (!word) return;
      out.push(
        h('span', { key: `${i}-${j}`, style: { color: run.answer ? colour[run.answer] : colour.ink, whiteSpace: 'pre' } }, word),
      );
    }),
  );
  return out;
}

function titleSize(runs: Run[]): number {
  const length = runs.reduce((n, r) => n + r.text.length, 0);
  return length > 110 ? 46 : length > 80 ? 52 : 60;
}

function layout(card: CardContent) {
  return h(
    'div',
    {
      style: {
        // Satori sizes a box without its padding: the content box plus the padding is the whole card.
        width: CARD_WIDTH - 2 * PAD_X,
        height: CARD_HEIGHT - PAD_TOP - PAD_BOTTOM,
        display: 'flex',
        flexDirection: 'column',
        padding: `${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px`,
        backgroundImage: `linear-gradient(135deg, ${colour.night} 0%, ${colour.dusk} 55%, ${colour.dawn} 100%)`,
        color: colour.soft,
        fontFamily: 'Outfit',
      },
    },
    h('div', { style: { fontSize: 24, color: colour.faint, marginBottom: 22 } }, card.kicker),
    h(
      'div',
      { style: { display: 'flex', flexWrap: 'wrap', width: CARD_WIDTH - 2 * PAD_X, fontSize: titleSize(card.title), fontWeight: 600, lineHeight: 1.08, letterSpacing: -1.2 } },
      ...words(card.title),
    ),
    h(
      'div',
      { style: { display: 'flex', gap: 48, width: CARD_WIDTH - 2 * PAD_X, marginTop: 'auto', marginBottom: 28 } },
      ...card.pills.map((p, i) =>
        h(
          'div',
          { key: i, style: { display: 'flex', flexDirection: 'column', gap: 10, width: 512 } },
          h('div', { style: { fontSize: 22, color: colour.faint } }, p.question),
          h(
            'div',
            { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 } },
            ...p.items.map((item, j) =>
              h(
                'div',
                {
                  key: j,
                  style: {
                    display: 'flex',
                    padding: '6px 18px',
                    borderRadius: 999,
                    fontSize: 24,
                    fontWeight: 600,
                    ...(item.answer
                      ? { backgroundColor: colour[item.answer], color: colour.night }
                      : { border: `2px dashed ${colour.soft}`, color: colour.ink }),
                  },
                },
                item.words,
              ),
            ),
            ...(p.note ? [h('div', { style: { fontSize: 22, color: colour.soft } }, p.note)] : []),
          ),
        ),
      ),
    ),
    h('div', { style: { width: CARD_WIDTH - 2 * PAD_X, height: 0, borderTop: `3px dotted ${colour.guide}`, marginBottom: 20 } }),
    h(
      'div',
      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: CARD_WIDTH - 2 * PAD_X, fontSize: 22 } },
      h(
        'div',
        { style: { display: 'flex', fontSize: 34, color: colour.ink } },
        h('span', { style: { fontWeight: 400 } }, 'clean'),
        h('span', { style: { fontWeight: 600 } }, 'tape'),
      ),
      h('div', { style: { color: colour.soft } }, "Data by CoinGecko API · Labels are CleanTape's own. Not financial advice."),
    ),
  );
}

/** The card as a PNG. */
export async function renderCard(card: CardContent): Promise<Uint8Array<ArrayBuffer>> {
  const svg = await satori(layout(card), { width: CARD_WIDTH, height: CARD_HEIGHT, fonts: loadFonts() });
  return new Uint8Array(new Resvg(svg, { fitTo: { mode: 'width', value: CARD_WIDTH } }).render().asPng());
}

# Look and feel

How CleanTape looks and moves, and the rules that keep every screen in that style. The pages follow this
page. **A screen that departs from it changes this page in the same PR, or doesn't merge.**

**Status (Dec 6):** v1. Pim chose the direction on Dec 6: the layout shared by the four boards on the
design canvas [CleanTape design directions](https://claude.ai/artifact/JWopoXypkDQVyfyFNumctr), in a
palette drawn from Solana's own learning pages ([solana.com/learn/getting-started](https://solana.com/learn/getting-started),
read top to bottom in Pim's Chrome on Dec 6: its CSS variables, its text and surface colours, and its logo
gradient). That is board D, **Solana night**, chosen over A Paper tape, B Lab report and C Night terminal
from the UI UX Pro Max exploration. Nothing is built yet; Phase 2, task 1 turns the tokens below into
the MUI theme.

**The reference** is the clickable mockup in [mockup/index.html](mockup/index.html): open it in a
browser. Where this page and the mockup differ, this page wins. Its shortcuts are listed under "Mockup
only" below.

## The idea

**Read the tape at night.** Solana's own pages are black with a purple dusk and a purple-to-green line of
light; CleanTape borrows that night so it feels at home on Solana, then uses colour for one job only: to
say what the trading and the exit look like. Everything else is quiet grey, so the two answers are read
in a second.

| Screen | What it is | What makes it CleanTape |
| --- | --- | --- |
| Today's tape | The day's trending Solana tokens, ranked by how concentrated their trading is | Two chips per token, the day's date, a search on top |
| A token check | The two answers, their numbers, confidence and evidence | One card per question, each answer a coloured chip with its sentence and its numbers |
| The wallet check | How much of a wallet sits in tokens with concentrated trading or a thin exit | Read-only said before anything else; a sample wallet for judges |
| Method | Every formula and the validation results | The scorecard: what was expected, what CleanTape said, whether it was right |

## Rules

1. **Every number is real.** Counts, labels, confidence and dates come from stored checks, never a timer,
   a random number or a script. A sample or mockup state says so on the screen (REVIEW.md).
2. **Two answers first, in three colours.** Coral for "mostly a few wallets" and "thin", amber for
   "mixed" and "tight", green for "spread across many traders" and "deep". Each colour means its answer
   and nothing else. Colour is never the only sign: every chip carries its words, and a warning chip an
   icon.
3. **Signals, not accusations.** No red alarm styling beyond the chip, no skulls, no "scam" or "rug"
   anywhere in the interface, and every answer sits next to its window and its confidence.
4. **Every number links to its evidence.** A trade, a wallet, a holder, a pool or a removal opens on
   Solscan in one click; "how this is computed" is on every check.
5. **Untrusted text looks like data.** Token names and symbols are escaped, cut to their limits and never
   styled by their own content; addresses are in the mono font.
6. **Our own look.** The palette is drawn from Solana's public pages; no Solana logo, mark, wordmark or
   proprietary font (Diatype) is used, nothing suggests CleanTape is made by Solana or CoinGecko, and it
   must look nothing like the Builder Kit recipes. Fonts are under the Open Font License.
7. **Phone first.** Designed at 375px, checked at 1280px. No sideways scroll at any width; at 375px the
   tape's table becomes one card per token.
8. **Attribution and the disclaimer on every screen:** "Data by CoinGecko API" and "Labels are
   CleanTape's own, computed from public data. Not financial advice."

## Colour

Tokens are CSS custom properties on `:root` and the same values in the MUI theme (`createTheme`);
components use the theme's semantic names, never raw hex. The source column says where each came from on
solana.com.

| Token | Hex | Meaning | From solana.com |
| --- | --- | --- | --- |
| `--night` | `#000000` | The top of the page | The page's black sections |
| `--dusk` | `#14001D` | The purple dusk the top fades through | Its `linear-gradient(#000, #14001D)` |
| `--ground` | `#121212` | The page | `--body-bg` |
| `--surface` | `#18181B` | Cards, panels, the search box | Its card colour |
| `--raised` | `#1D1F21` | Hover, the current nav item | `--mdx-details-bg` |
| `--line` | `#27272A` | Borders | Its border colour |
| `--line-strong` | `#414141` | Input and button borders, the meta rules | `--mdx-details-border` |
| `--ink` | `#FAFAFA` | Headings, key numbers | `--body-text` |
| `--body` | `#D4D4D8` | Body text | Its most-used text colour |
| `--muted` | `#A1A1AA` | Secondary text, meta, labels | Its secondary text |
| `--purple` | `#9945FF` | Primary buttons (white text) | Solana purple, light-mode links and the gradient's first stop |
| `--link` | `#B37BFF` | Links, focus rings | A lighter step of the purple, for text on dark |
| `--tint` | `#2A1150` | The highlight behind the key sentence | A dark step of the purple |
| `--gradient` | `#9945FF` → `#8752F3` → `#5497D5` → `#43B4CA` → `#28E0B9` → `#19FB9B` → `#14F195` | Only the 2px rule under the top bar, and the edge of a share card | The logo's gradient stops |
| `--few` | `#FF7A7A` | "Mostly a few wallets", "thin": the card's top edge, bars | A lighter step of its red callout |
| `--few-text`, `--few-fill`, `--few-edge` | `#FFB4AB` on `#5C0909`, border `#810E0E` | The chip | `--callout-red-bg`, `--callout-red-border` |
| `--mixed`, `--mixed-fill` | `#F5B83D` on `#3A2A00` | "Mixed", "tight", medium confidence | Its yellow callout `#E6AB09`, lightened |
| `--spread`, `--spread-fill` | `#14F195` on `#06301F` | "Spread across many traders", "deep" | Solana green, the gradient's last stop |

**Contrast (checked Dec 6, WCAG 2.2):** on `--ground`: `--ink` 18.0:1, `--body` 12.7:1, `--muted`
7.3:1, `--link` 6.4:1, `--few` 7.4:1, `--mixed` 10.5:1, `--spread` 12.5:1. Each is a little lower on
`--surface` (`--muted` 6.9:1, `--link` 6.1:1, the rest higher). The chips: `#FFB4AB` on `#5C0909` 8.3:1, `#F5B83D` on `#3A2A00` 7.8:1, `#14F195` on
`#06301F` 9.7:1. White on `--purple` is 4.5:1, so `--purple` is a fill only; as text on the ground it is
4.2:1 and is never used that way (links use `--link`). Solana's own `#848895` secondary text (5.3:1) and
`#71717A` (3.9:1) are not used for text.

## Type

| Role | Font | Use |
| --- | --- | --- |
| Headings and body | **IBM Plex Sans** 400, 500, 600, 700 | Page titles 30 to 44px (`clamp`), section titles 20px, the answer chips 24px on a check, body 15 to 17px, never below 12px |
| Numbers and addresses | **IBM Plex Mono** 400, 500 | Every figure, mint and pool addresses, transaction hashes, times; tabular numbers |

Plex Sans is the closest free grotesk to Solana's Diatype. Both fonts are under the Open Font License,
self-hosted from the `@fontsource` packages (WOFF2, `font-display: swap`) so the content security policy
allows fonts from `'self'` only; the mockup loads them from Google Fonts. Line height 1.5 for body text,
1.1 for headings; headings use `text-wrap: balance`.

## Shapes

- Radius 10px for cards, panels, buttons and inputs; 8px for nav items; 999px for chips; 4px for bars
  and highlights.
- Borders 1px `--line`; an answer card has a 4px top edge in its answer's colour.
- Touch targets at least 44px tall (buttons and inputs 48px); buttons have 18px side padding.
- Icons are simple inline stroke SVGs (2px stroke): a warning circle on coral chips. No emoji.
- The mark is the word "CleanTape" in Plex Sans 700, with the line "Is the trading real? Could the big
  holders get out?" beside it. No logo yet.

## Motion

- Hover and press: 180ms colour change.
- An answer that arrives after the page (an uncached check) fades in over 200ms in its place; the space
  is held so nothing jumps.
- With `prefers-reduced-motion: reduce`, nothing moves.
- Nothing moves on its own: no tickers, no counting-up numbers, no pulsing alerts.

## The top bar

On every page: the mark (to Today's tape), the nav (Today's tape, Check a token, Check a wallet, Method),
with the current page on `--raised` and `aria-current="page"`, and the gradient rule underneath. At 375px
the nav wraps under the mark.

## Screen by screen

### Today's tape (`/`, `/tape/:date`)

- The title, then one line: what the tape is, when it was made (Manila time) and how many tokens it has.
- The search: one input for a mint address or a name, and a purple Check button. A name search lists the
  matches with their mints, so look-alikes are told apart.
- The table, one row per token: the token (symbol, short mint, DEX), the activity chip with its one line,
  the exit chip with its one line, and the 24-hour trades and volume. Ranked by the activity answer, few
  wallets first. At 375px each row is a card with its labels.
- Under the table: the disclaimer and a link to Method. Past tapes by date at the bottom.

### A token check (`/token/:mint`)

- A small "Token check" label, the token's symbol and "on Solana" as the `h1`, the full mint in mono, the
  main pool, its DEX and age, and when the check was made.
- Share and "Check another token" buttons.
- Two answer cards side by side (stacked at 375px): the question in small capitals, the answer chip, one
  sentence with the key fact highlighted on `--tint`, three numbers in mono (activity), or two bars,
  holders against what the pools could absorb (exit), then the extra lines ("mostly micro-trades",
  "liquidity was removed", wallets that didn't buy on the market) and a link to the evidence.
- A row of facts: confidence with what lowered it (amber rule), the token's facts from CoinGecko, and the
  anomalous count.
- "Evidence and how this is computed", a disclosure: the wallets, trades, holders and pools behind each
  answer, each linked, then the endpoints and a link to the formulas.

### The wallet check (`/wallet`)

- "Read-only: nothing to sign, no private key, no seed phrase" before any button.
- The address input, "Connect a wallet (read-only)" and "Use the sample wallet".
- The result: the share of the wallet's value in tokens with concentrated trading, the share in tokens
  with a thin exit, and the list of tokens checked with their two chips.
- The privacy note, under the result, saying what is kept and for how long.

### Method (`/method`)

- The two questions, each in a card with what is measured.
- The validation set's table: token, expected, what CleanTape said, right or not, why.
- Links to the full methodology and the thresholds with the date they were set.

### Share card (an image)

1200 × 630, `--ground` with the dusk at the top and the gradient along the bottom edge: the symbol, the
two chips, the date and time, "Data by CoinGecko API" and "Not financial advice". No price, no call to
action.

## Every page's own states

Loading (a dashed panel holding each answer's space with "Checking the trades…" or "Reading the
holders…"), failed ("Couldn't check this token. Try again in a moment."), a cap reached (its sentence from
the data dictionary, with the last stored check under it), not found, no pools, stale data (its age), and
low confidence. Each is designed in this style and screenshotted at 375px and 1280px (build plan, Phase 5,
task 2).

## Accessibility

- One `h1` per page, sections with headings, a skip link first.
- Real `<button>`, `<a href>`, `<label>`, `<input>`, `<details>`; the bars have a text alternative; chips
  carry words.
- Focus rings: 2px `--link`, offset 2px, on every interactive element, MUI's included
  (`.Mui-focusVisible`).
- Contrast as in Colour above; meaning never by colour alone; reduced motion respected; no sound.

## Mockup only

The mockup is one static file for checking the look by eye, not the app:

- Its labels are the expected answers from [validation.md](validation.md), and its numbers are the Dec 6
  spikes', as the banner on every screen says. Rows marked "not in this mockup" have no expectation. The
  wallet result shows no numbers, because the sample wallet isn't chosen yet (spike 11).
- Its buttons only switch screens; nothing is fetched or stored.
- It loads the fonts from Google Fonts; the app self-hosts them.
- Checked on Dec 6 in Chromium at 375px and 1280px: no console error, one visible `h1` per screen, no
  sideways scroll.

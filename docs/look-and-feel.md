# Look and feel

How CleanTape looks and moves, and the rules that keep every screen in that style. The pages follow this
page. **A screen that departs from it changes this page in the same PR, or doesn't merge.**

**Status (Dec 8):** v2, **Night chart**. Pim chose it on Dec 8, replacing v1 (Solana night, Dec 6). It
comes from 12 Beautiful News cards by Information is Beautiful that Pim collected: their visual language
was extracted, three directions were drawn from it (A Night chart, B Spectrum, C Daylight), and A was
developed into this system. The whole study, the directions, the system and a mockup of every screen are
on the design canvas [CleanTape design: Night chart](https://claude.ai/artifact/3pur1TzeGPup1zD9zh7nNy).
The cards were studied for style only: no artwork, chart or wording is reused. Nothing is built yet;
Phase 2, task 1 turns the tokens below into the MUI theme.

**The reference** is the clickable mockup in [mockup/index.html](mockup/index.html): open it in a
browser (`#tape`, `#token`, `#wallet`, `#method`, `#share`). Where this page and the mockup differ, this
page wins. Its shortcuts are listed under "Mockup only" below.

## The idea

**Read the tape the way Beautiful News reads the world.** Every card in the references makes one finding
obvious in a second: a title that states it, one chart that proves it, the source at the foot, all on one
gradient field with white type and one sharp accent. CleanTape has the same job for a token's trading.
It keeps the cards' indigo night on every page, so its three answer colours can mean one thing each, and
it draws each answer as a true chart instead of a row of numbers.

What the references share, and what CleanTape takes from each:

| Aspect | In the references | In CleanTape |
| --- | --- | --- |
| Colour | One diagonal gradient per card, white for everything else, one accent in a far hue | One night gradient everywhere; the accents are the three answers |
| Type | A round geometric sans; big figures in a light condensed face; units small and raised | Outfit and Barlow Condensed (below) |
| Contrast | White at 100, 80, 60 and 50%, never greys; dotted guides at 30 to 50% | Ink, soft and faint text tinted to the field; dotted rules |
| Composition | Title on top, one chart filling most of the card, a thin foot with brand and source | A check leads with its finding, then one chart per answer, then the facts; the source on every screen |
| Charts | Area-true circles, pictograms, hanging bars, lines with bands, labels on the marks, no legends | Units, nested circles, rings, bubbles, hanging bars (Charts, below) |
| Hierarchy | Finding, figure, label, source | The same |

| Screen | What it is | What makes it CleanTape |
| --- | --- | --- |
| Today's tape | The day's trending Solana tokens, ranked by how concentrated their trading is | The finding as the title, a bubble chart of the day's volume coloured by answer, then one row per token with two answer pills |
| A token check | The two answers, their numbers, confidence and evidence | The finding as the title; one card per question, each with its pill, one chart and its big figure |
| The wallet check | How much of a wallet sits in tokens with concentrated trading or a thin exit | Read-only said before anything else; two area-true circles; a sample wallet for judges |
| Method | Every formula and the validation results | The scorecard: what was expected, what CleanTape said, whether it was right |

## Rules

1. **Every number is real.** Counts, labels, confidence and dates come from stored checks, never a timer,
   a random number or a script. A sample or mockup state says so on the screen (REVIEW.md).
2. **One field.** Every page and share card sits on the same night gradient. No gradient per token or per
   answer: colour belongs to the answers.
3. **Three answer colours, one meaning each.** Coral for "mostly a few wallets" and "thin", amber for
   "mixed", "tight" and medium or low confidence, mint for "spread across many traders" and "deep". Never
   decoration, never on links or buttons, never on notices about the service itself (a cap, a time limit,
   a stored answer, CoinGecko unreachable): those are status notes in white on `--panel-strong`. Colour is never the only sign: every pill carries its words,
   and a coral pill a warning icon.
4. **The finding is the title.** A check's or a tape's heading says what the data shows, in plain words,
   with the key phrase in its answer's colour ("QAURA: 5 wallets made about half the trades").
5. **One true chart per answer**, labelled on its marks, with its window and source under it and a text
   alternative. No props, no 3D, no pies.
6. **Signals, not accusations.** No red floods, no skulls, no "scam" or "rug" anywhere in the interface;
   a pill is as loud as an answer gets, and every answer sits next to its window and its confidence.
7. **Every number links to its evidence.** A trade, a wallet, a holder, a pool or a removal opens on
   Solscan in one click; "how this is computed" is on every check.
8. **Untrusted text looks like data.** Token names and symbols are escaped, cut to their limits and never
   styled by their own content; addresses are in the mono font.
9. **Our own look.** Inspired by Beautiful News, copying none of it; nothing suggests CleanTape is made by
   Information is Beautiful, Solana or CoinGecko, and it must look nothing like the Builder Kit recipes.
   Fonts are under the Open Font License.
10. **Phone first.** Designed at 375px, checked at 1280px. No sideways scroll at any width; at 375px every
    row becomes a card.
11. **Attribution and the disclaimer on every screen and card:** "Data by CoinGecko API" and "Labels are
    CleanTape's own, computed from public data. Not financial advice."

## Colour

Tokens are CSS custom properties on `:root` and the same values in the MUI theme (`createTheme`);
components use the theme's semantic names, never raw hex.

| Token | Value | Meaning | From the references |
| --- | --- | --- | --- |
| `--field` | `linear-gradient(135deg, #0F0C29 0%, #1E1A45 55%, #302B63 100%)`, fixed to the viewport | Every page and share card | The night field of "Light from darkness" and "HPV vaccine" |
| `--night` | `#0F0C29` | The field's start; text on answer pills | Its first stop |
| `--dusk` | `#1E1A45` | The field's middle | Its middle stop |
| `--dawn` | `#302B63` | The field's end | Its last stop |
| `--panel` | `rgba(255,255,255,.06)` (about `#221E4F`) | Cards, rows, tiles; no borders, no shadows | The cards' faint chart panels |
| `--panel-strong` | `rgba(255,255,255,.12)` | The current nav item, hover, a status note (with `--ink` text) | |
| `--guide` | `rgba(255,255,255,.3)` | Dotted rules, chart guides, a chart's unfilled marks, and the edges of outlined buttons whose words already pass; never text, never a field's only edge | The cards' dotted guides |
| `--outline` | `#9894D0` | The edge of a text field, which needs 3:1 (at least 3.8:1 here; added Dec 13 after the colour guide's check) | White at about 55%, tinted |
| `--input` | `rgba(15,12,41,.55)` | A text field's fill | `--night` at 55% |
| `--ink` | `#FFFFFF` | Titles, figures | |
| `--soft` | `#CBC8EC` | Body text | White at about 80%, tinted to the field |
| `--faint` | `#AEAADD` | Labels, meta | White at about 60%, tinted (lightened from `#A29DD6` on Dec 10 for AA on cards) |
| `--few` | `#FF6B81` | "Mostly a few wallets", "thin": pills, unit dots, circles | The coral line of "HPV vaccine" (`#FC6379`), lifted |
| `--mixed` | `#FFBF73` | "Mixed", "tight", medium and low confidence | The amber of "Light from darkness" |
| `--spread` | `#61FEC3` | "Spread across many traders", "deep" | The mint of "HPV vaccine" |
| `--link` | `#A9A5FF` | Links, focus rings | The lavender of "Light from darkness" (`#908CFF`), lifted |
| `--button` | `#5C4FD6` | Primary buttons (white text) | Its purple panel colour |
| `--key` | `#FFF100` | Sample and mockup notices only | The yellow accent of "India solar" and "US child poverty" |

**Contrast (computed Dec 7, WCAG 2.2; `--faint` Dec 10), on `--dusk`:** `--ink` 16.3:1, `--soft` 10.1:1, `--faint` 7.4:1,
`--link` 7.4:1, `--few` 6.0:1, `--mixed` 10.0:1, `--spread` 12.8:1. On `--dawn`, the field's lightest
corner, the lowest are `--few` 4.6:1 and `--faint` 5.8:1, still AA; on a `--panel` card there, `--faint`
is 4.9:1 (it was 4.2:1 at `#A29DD6`, which `scripts/check-pages.ts` caught). On `--night` everything is higher.
The pills: `--night` text on `--few` 6.9:1, on `--mixed` 11.7:1, on `--spread` 14.9:1. White on
`--button` 5.9:1. The answer colours also differ in lightness (relative luminance about 0.30, 0.62 and
0.79), so they stay apart without hue.
Edges (Dec 13, WCAG 1.4.11): `--outline` is at least 3.8:1 against the field, a panel and the input's own
fill at every corner; `--guide` is 2.2 to 2.7:1, so it is never a text field's only edge.
`--few` on a `--panel` at `--dawn` is 3.9:1, so coral text is used only large (titles, figures), where 3:1
applies.

## Type

| Role | Font | Use |
| --- | --- | --- |
| Titles, labels, body | **Outfit** 400, 500, 600 (300 in the mark only) | Titles 32 to 52px (`clamp`), weight 500, line height 1.04, tracking −0.025em, `text-wrap: balance`; then the scale below. Never below 14px |
| Figures | **Barlow Condensed** 300 and 400, tabular | Every figure a person compares: XL 96 to 112px for a check's headline figure, L 56, M 30 to 34 in rows and fact tiles, S 22 to 24. Never bold. Units (%, ×) at about 35% of the size, raised |
| Addresses, hashes | **IBM Plex Mono** 400, 500 | Mint, pool and wallet addresses, transaction hashes: 14px, and 15px for what a visitor types |

**The scale (Dec 13, after the typography guide's check, which found Outfit at 13 sizes).** Outfit is
used at six sizes besides the page title, each a theme variant; a component picks a variant and never sets
a size or weight of its own:

| Size | Variants | Use |
| --- | --- | --- |
| 24px, 500 | `h2` | Section titles |
| 20px, 500 or 600 | `h3`, `titleStrong` (600) | Card titles; a token's symbol in a row, a scorecard name, the forward test's result |
| 17px | `body1`, `pillLarge` (600) | Running text; the pills on a check |
| 16px | `subtitle` (500), `button` (600), `control` (400) | Small headings inside a card, buttons, nav items |
| 15px | `body2`, `pill` (600) | Dense rows, notes, captions beside a figure; the pills in rows |
| 14px | `label` | Field labels, chart labels (`chartType.label`), figure captions |

IBM Plex Mono is `mono` (14px) and `field` (15px). Emphasis inside running text is `<strong>` at 600 in
`--ink`, never a new size. Left outside the scale on purpose: the page title, the mark (its own sizes and
weights 300 and 600), figures in Barlow Condensed with their raised units, and the figures drawn in a
chart's SVG. `scripts/check-pages.ts` measures every text on every page and fails one in Outfit or Plex
Mono at a size not listed here (outside `h1` and `svg`). Spacing uses the theme's steps of the 8px base
(`theme.spacing`: 1 is 8px, 1.5 is 12px, 2 is 16px, 3 is 24px), never a hand-written pixel gap.

All three are under the Open Font License, self-hosted from the `@fontsource` packages (WOFF2,
`font-display: swap`) so the content security policy allows fonts from `'self'` only; the mockup loads
them from Google Fonts. Sentence case everywhere; no tracked capitals.

## Shapes

- Radius 999px for pills and nav items, 16px for cards and panels, 12px for buttons and inputs, 7px for
  bar ends.
- Panels are `--panel` with no border and no shadow; separators are 2px dotted `--guide` rules.
- Touch targets at least 44px tall (buttons 48px, inputs 52px); buttons have 20 to 24px side padding.
- Running text (every paragraph and bulleted list) stops at `46ch`, about 70 characters a line in Outfit,
  at every width (`layout.measure`; added Dec 13 after the layout guide's check, which found lines of 86 to
  159 characters at 1280px). Wide screens get columns, not longer lines. The page check fails a paragraph
  over about 80 characters a line.
- Fact tiles sit in a grid that fills each row with tiles at least 200px wide, so they share a row from
  tablet width up.
- Layout uses start and end (`paddingInlineStart`, `insetInlineStart`), never left and right.
- Spacing steps 4, 8, 12, 16, 24, 32, 48, 72. The page gutter is `max(3vw, 16px)`; content is at most
  1180px wide.
- Icons are simple inline stroke SVGs (2 to 2.4px stroke): a warning circle on coral pills, a lock on
  the read-only note. No emoji.
- The mark is the word "clean**tape**" in Outfit 300 and 600, after the cards' two-weight brand line. No
  logo yet.

## Components

- **Answer pill:** a solid fill in the answer's colour with `--night` text, weight 600; coral adds the
  warning circle. 15px in rows, 17px on a check. An amber outline pill qualifies an answer (confidence);
  a dashed white outline pill means no data (or "not in this mockup").
- **Answer card:** `--panel`, the question as its heading with the pill on the right, then its chart and
  big figure side by side, one sentence with the key fact on an 18% tint of the answer's colour, a row of
  figures under a dotted rule, and a link to the evidence.
- **Fact tile:** a label, the value (or an outline pill), and one line of context.
- **Tape row:** the symbol and the short mint with its DEX, two answer columns (label, pill, one line)
  and the figure with its label. A flex row that wraps, so at 375px it is a card with no table.
- **Search:** one mono input (`--input` fill, 1px `--outline` edge) and a Check button.
- **Status note:** `--panel-strong`, radius 12, an info circle and `--ink` text, for anything the service
  says about itself (a cap, a pause, a time limit, an answer stored earlier or made under an older method).
  It carries no answer colour, so amber keeps meaning "mixed" and medium or low confidence.
- **Buttons:** at most one filled `--button` in view, for the screen's main action (a Check that
  submits, or "Check again" when a check failed in a way a second try can clear); every other button
  is outlined in `--guide` with `--ink` words, from the theme's one outlined style. "Check another token"
  is outlined: on a check, reading the finding is the main task. The page check fails a view with two
  filled buttons.
- **Mockup banner:** `--key` with `--night` text, on every mockup and sample screen.

## Charts

| Chart | Shows | Where | From the references |
| --- | --- | --- | --- |
| Units | 100 dots for a trade sample; the share made by the busiest 5 wallets in the answer's colour, the rest white at 28% | Token check, activity; share card | The fish pictograms |
| Nested circles | Area-true: the market buyers' value and what the pools could absorb, the larger behind, both resting on the base, with both values on the circles. The buyers' circle is in the answer's colour; the pools' circle is `--soft`, not an answer colour (the mockup's mint pool was a shortcut: mint means "deep") | Token check, exit; share card; wallet shares | "Children and pneumonia", "Breast cancer deaths" |
| Rings | Turnover: one filled ring is the pool's value, each open ring one more pool's worth traded in 24 h | Token check, activity | The solar circles |
| Bubbles | Today's tape: circle area is 24 h volume, colour is the activity answer, a dashed ring has no answer | Today's tape | The solar circles |
| Hanging bars | Values hanging from a baseline, fading into the field | Spare form for comparisons | "US crime down" |

Every chart: the finding in its title or the sentence beside it, labels on the marks, no legend, its
window and source under it, a `role="img"` text alternative, and readable without colour.

## States

Added Dec 13 after the interaction guide's check (`ui-guide/interaction.md`), which found no pressed state
anywhere: the ripple is off and nothing replaced it.

- **Hover** (pointer only): a `--panel` white layer, or the control's own hover tint, plus a second sign:
  a link's underline thickens to 2px, a tape row's symbol is underlined, a nav item's words turn `--ink`,
  an outlined button's edge brightens.
- **Pressed:** a `--panel-strong` white layer over whatever the control shows (filled buttons, outlined
  buttons, nav items, links, tape rows), at once. White on a pressed `--button` stays 4.6:1. The page
  check fails a button that looks the same held down as hovered.
- **Focus:** the 2px `--link` ring, for keyboard focus only (`:focus-visible`); a tape row draws it
  around the card when its link has keyboard focus.
- **Current page** in the nav: `--panel-strong` fill and weight 600, so it differs from hover by more
  than its tint.
- **Disabled:** MUI's faded look, only while a check runs, with the reason beside it.
- **Working:** the wallet check's button keeps its fill, shows a spinner and reads "Checking…"; the
  waiting panel scrolls into view, and when the answer (or the reason there is none) arrives, the page
  moves to it and it takes the focus, so on a phone the result is never below the screen (added Dec 13,
  after the usability guide's check, which found the panel at 975px on a 812px phone).
- **Retry:** a check that failed in a way a second try can clear (CoinGecko unreachable, the site busy, a
  failed request) shows "Check again", which asks again only for the answers that failed; a cap, a pause
  or a token not found doesn't, because trying again can't help.
- **Opens:** a disclosure ("Evidence and how this is computed") ends with a chevron that turns when it
  opens.
- **Tape rows:** the symbol is the link and the keyboard stop; a click anywhere else on the card opens the
  same check unless the visitor was selecting text, so a row's words and figures can be copied.

## Motion

- Hover: 180ms colour change. Press: at once, with no fade.
- An answer that arrives after the page (an uncached check) fades in over 200ms in its place; the space
  is held so nothing jumps.
- With `prefers-reduced-motion: reduce`, nothing moves.
- Nothing moves on its own: no tickers, no counting-up numbers, no pulsing alerts.

## The top bar

On every page: the mark (to Today's tape), the nav (Today's tape, Check a token, Check a wallet, Method)
as pills with the current page on `--panel-strong` and `aria-current="page"`, and a dotted rule
underneath. At 375px the nav wraps under the mark.

## Screen by screen

What each screen is for, ranked (the usability guide's Rule 1, added Dec 13). The primary goal gets the
strongest emphasis and the one filled button, if any; the secondary steps down; the tertiary sits in plain
text or a closed panel.

| Screen | Primary | Secondary | Tertiary |
| --- | --- | --- | --- |
| Today's tape | Read the day's finding (the title) and see which tokens it is about (the rows) | Check a token of one's own (the search, its filled Check) | Share, the forward test, past tapes, the disclaimer |
| A token check | Read the finding (the title) | The two answer cards with their pills and charts; checking again or another token (outlined) | The fact tiles, the evidence panel, the method link |
| The wallet check | Check a wallet, then read how much of it sits in each kind of token | Connect a wallet or use the sample (outlined) | What was counted and left out, the privacy note |
| Method | Read how the answers are made, and the scorecard's total | Each validation token's card | The forward test, the links to the formulas, what CleanTape keeps |

### Today's tape (`/`, `/tape/:date`)

- One line: "Today's tape", the date and when it was checked (UTC, the time zone the tape's day is counted in).
- The finding as the `h1`, with its key phrase in the answer's colour, then one paragraph: what the tape
  is and how much was traded between the tokens. When most of the day's exit answers are thin, one more
  sentence says the label alone doesn't tell them apart and points at each row's multiple (added Dec 10,
  after 14 of 19 and 15 of 20 were thin on the first two days).
- The search: one input for a mint address or a name, and a Check button. A name search lists the
  matches with their mints, so look-alikes are told apart.
- The bubble chart beside the title (under it at 375px), with its caption.
- "Ranked by how concentrated the trading is", then one tape row per token, few wallets first.
- Under the list: the disclaimer, a link to Method, past tapes by date.
- Built Dec 9 (`src/pages/TapePage.tsx`): each row's line under a pill is the token check's own finding,
  so a token reads the same in both places; a row with no answer has a dashed "No answer" pill, and a low
  confidence adds the amber outline pill. The bubbles draw only tokens whose trending pool lists 24-hour
  volume, and the caption says how many are left out. The symbol is the row's link, stretched over the
  card, and the card shows the focus ring. Search by name is not built yet: the input takes a mint.
- Dec 9, later: the title has two key phrases, the activity half and then the exit half (", and 4 have a
  thin exit" in `--few`, or ", and none has a thin exit" in `--spread`), and the paragraph under it
  defines a thin exit in one sentence.

### A token check (`/token/:mint`)

- One line: "Token check" and when it was checked; the finding as the `h1` ("QAURA: 5 wallets made about
  half the trades, and its holders own 5× what the pool could absorb"); the full mint in mono; the main
  pool, its DEX and age. A mixed answer names what made it mixed: the busiest wallets' share, or, when that
  share is low enough for "spread", its micro-trades ("QI: 100% of its trades were under $5", Dec 10).
- Share and "Check another token" buttons.
- Two answer cards side by side (stacked at 375px), each with its pill and its confidence (an amber
  outline pill when medium or low, plain words when high), and "What lowered the confidence" with each
  gap's sentence. Activity: the units chart and the sample's share, the sample's span, the last hour's
  sentence, the extra lines, traders, trades per trader and the average trade in 24 h, the turnover rings
  (from 1.5 times the pool, at most 100 drawn), the link to the wallets. Exit: the nested circles and
  the multiple, the sentence, the extra lines (wallets that didn't buy on the market, removals, an emptied
  pool), the top 10 and the largest buyer against the pools, the holders counted, the link to the
  holders and pools.
- Three fact tiles: the token's age and whether it is an established market, the anomalous share, and
  the exit pool's locked liquidity with holder growth. Confidence sits on each card instead of a tile,
  because each answer has its own.
- "Evidence and how this is computed", a disclosure that a card's evidence link opens: the wallets,
  trades, holders, pools and removals behind each answer, each linked to Solscan, then what was read from
  CoinGecko (each input, its status and when it was fetched), what CleanTape can't see, and a link to the
  formulas.
- A stored answer shown because of a cap or a pause says so in amber on its card: "Checked on <date>"
  and the cap's sentence. While an answer is on the way its space is a dashed panel ("Checking the
  trades…", "Reading the holders…"); the title is written from whichever answers have arrived.

### The wallet check (`/wallet`)

- The question as the `h1`, then "Read-only: nothing to sign, no private key, no seed phrase" in a mint
  tinted note before any button.
- The address input, "Connect a wallet (read-only)" and "Use the sample wallet".
- The result: two area-true circles filled to the share of the wallet's value in tokens with
  concentrated trading and in tokens with a thin exit, then the tokens checked, each with its two pills.
- The privacy note under the result, saying what is kept and for how long.
- Built Dec 9: the result is a card titled with the finding ("5% of this wallet sits in tokens with a
  thin exit"), the two circles (a dashed coral ring for the whole counted value, a filled coral circle
  resting on its base for the share), then the line of what was counted and left out, an amber note when
  the check stopped short (with "Check again" when time ran out), and the tokens as the tape's rows with
  the holding's value in place of the trading figure. The sample wallet button is hidden until it is
  chosen.

### Method (`/method`)

- The title, then the two questions, each in a card with what is measured.
- The scorecard: one row per validation token with what it tests, the expected answers as pills, and what
  CleanTape said.
- Links to the full methodology and the thresholds with the date they were set.
- Built Dec 9: the scorecard's title is the total ("The scorecard: 14 of 17 answers right"), then a line
  saying how the set was made and how many were missed. Each token is a card: its name, what it tests, the
  recording's date and "Check it today"; then each question with "Expected:", what CleanTape said as its
  pill and confidence, and the verdict in words with a mark (✓ Right, ✗ Missed, ? Unclear, in amber when
  not right; nothing when the question isn't scored); then the reason. Dec 13: wherever the answers sit
  beside the name, the reason sits under the name in the first column, so its lines (capped at the
  measure) never stop partway under the answers; on a phone it comes after them.
- The forward test's result (Dec 13): one panel in two columns from 900px, the result, whether it is
  interim and what is graded on the left, "The numbers behind it" on the right, all in `body2` under the
  result's `titleStrong`. The page check fails a wide panel whose text fills less than 60% of its width.
- Section heads (Dec 13): the scorecard and the forward test open with their title and paragraph on the
  left (the paragraph at the measure) and their figures on the right from 900px, as `--panel` tiles with a
  `figureL` number and a `label` under it: answers right, missed and unclear; days graded, tokens graded
  and hours from lock to grade. Under 900px the tiles follow the paragraph. The page check fails an `h2`
  and its paragraph that use less than 60% of a wide row. Verdicts never use the answer
  colours, which keep their one meaning.

### Share card (an image)

1200 × 630 on `--field`: the date and time, the finding as the title with its key phrase in the answer's
colour, one supporting line, the two pills, the units chart and the nested circles, then a dotted rule,
the mark, "Data by CoinGecko API" and "Labels are CleanTape's own. Not financial advice." No price, no
call to action.

Built Dec 9 (`server/card.ts`): the kicker ("Token check · Wed, Dec 9, 12:17 PM UTC", or "Trending Solana
tokens · Tue, Dec 8, 2026 · checked at 3:10 AM UTC"), the finding as the page states it with its
key phrases in their colours (Outfit 600, 46 to 60px by length), then each question with its pills: a
check's answer and its confidence, or the tape's count of each label as its own pill, so a colour keeps
one meaning. A stranger's name is cut to 24 characters. The units chart and the circles are not drawn
yet. On the pages, "Copy share link" and "Post on X" (outlined buttons, `--ink` on `--guide`) sit under
the answer cards of a check and under the tape's title once the day's check is done.

## Every page's own states

Loading (a dashed panel holding each answer's space with "Checking the trades…" or "Reading the
holders…"), failed ("Couldn't check this token. Try again in a moment."), a cap reached (its sentence from
the data dictionary, with the last stored check under it), not found, no pools, stale data (its age), and
low confidence. A page that fails to render shows "This page couldn't load" inside the site's frame,
with a Reload button and never the error itself (added Dec 13, after a tab opened before a deploy asked
for wallet code the deploy had replaced and showed React Router's developer page): the site first
reloads once by itself when a deploy replaced its files, and the wallet page keeps working without its
connect part, saying to paste an address. While an answer is on its way the title says the token is being checked; when neither
answer came back, it says the token "couldn't be checked just now", and each card says why. Each state is
designed in this style and checked at 375px and 1280px, with reduced motion off and on, by
`scripts/check-pages.ts` (build plan, Phase 5, tasks 2 and 3): one `h1`, no sideways scroll, no console
error, every text at AA against the field's lightest colour, a focus ring on the first Tab, and nothing
moving when motion is reduced.

## Accessibility

- One `h1` per page, sections with headings, a skip link first.
- Real `<button>`, `<a href>`, `<label>`, `<input>`, `<details>`; every chart has a text alternative;
  pills carry words.
- Focus rings: 2px `--link`, offset 2px, on every interactive element, MUI's included
  (`.Mui-focusVisible`).
- Contrast as in Colour above; meaning never by colour alone; reduced motion respected; no sound.
- Targets at least 44 × 44px on a phone, except links inside a sentence; a tape row's symbol link is
  44 × 44px at least, and the whole card answers a click.
- Every page reflows at 320px with no sideways scroll, which is a 1280px window at 400% zoom, and at
  640px (200% zoom), and works on a phone on its side (844 × 390).
- Known limit (Dec 10): the type is sized in px, so it grows with the browser's zoom but not with the
  browser's text-size setting on its own. Zoom is how WCAG 1.4.4 is met here.

## Mockup only

The mockup is one static file for checking the look by eye, not the app:

- Its labels are the expected answers from [validation.md](validation.md), and its numbers are the Dec 6
  spikes', as the banner on every screen says. Pills marked "not in this mockup" have no expectation. The
  wallet result shows no numbers, because the sample wallet isn't chosen yet (spike 11).
- It was rendered from the design canvas on Dec 8: inline styles, a hash per screen, links that only
  switch screens; nothing is fetched or stored.
- It loads the fonts from Google Fonts; the app self-hosts them.
- Checked on Dec 8 in Chromium at 375px and 1280px, every screen: no console error, one visible `h1`, no
  sideways scroll.

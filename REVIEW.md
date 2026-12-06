# REVIEW.md: instructions for the AI reviewer

CleanTape is an entry in the Long Tail hackathon (Coingecko API and Superteam Earn), Analytics, Data &
Media track. It reads Coingecko's market and onchain data for Solana tokens, computes its own signals
about whether a token's activity and liquidity are what they seem, and shares the result. Read
`CLAUDE.md` (the guardrails, the Coingecko and Solana rules) and the docs in `docs/` first, once they
exist (`methodology.md`, `architecture.md`, `data-dictionary.md`, `build-plan.md`, and
`look-and-feel.md` for any change to a page). Review the diff against them. Be short and specific.

The site is public and free. It runs on free hosting plans that pause, not bill, when a limit is
reached, so an uncapped path can take the site down during judging. The Coingecko key is a hackathon
key; a leaked key takes the entry out of the running. Judges read the live site and the repo, and the
track is judged on whether the insight is original and **accurate**. Many rules below exist for those
reasons.

## Report as Important

These are the failures that matter here. Any instance is **Important**, never a nit.

1. **Secrets.** A Coingecko key (`CG-...`), a Solana secret key (a 64-byte array or a base58 key), an
   RPC URL with a key in it, a database connection string, a Vercel or Neon token, or any other secret
   in code, config, fixtures, tests, docs, screenshots, workflow files or `env.example`; `.gitignore`
   loosened for `.env*` or `.vercel/`. A secret reaching the browser: a `VITE_`-prefixed variable, a
   response body, an error message, a log line or a source map.
2. **Coingecko calls outside the one module, or without limits.** A call to Coingecko anywhere but the
   one server-side module; a call from the browser; a call without the cache, the per-visitor cap or a
   bound on pagination; a retry or poll loop without a bound; a cap or cache time raised or removed
   without the PR saying so; raw `fetch` instead of `@coingecko/coingecko-typescript`; a test or CI
   job that calls the live API instead of recorded fixtures.
3. **Inaccurate or overstated signals.** A score or label shown without its sample window, its
   confidence and a link to its evidence; a metric computed over mismatched windows; a Beta endpoint's
   empty answer treated as zero instead of as missing data; a label stated as fact ("scam", "rug",
   "wash trading") instead of a described signal; a formula that differs from `docs/methodology.md`; a
   scoring change without results on the validation set before and after.
4. **Fake signals.** Anything shown as real that isn't: a number, ranking, verdict, chart or "live"
   state driven by a timer, a random number or a fixed script instead of the API and the cache. A sample
   or demo state that doesn't say so.
5. **Untrusted text.** Token names, symbols, descriptions, URLs and metadata, memos, and anything read
   from the chain or an API are written by strangers. Report a path where any of it goes into HTML with
   `innerHTML`, `dangerouslySetInnerHTML`, `eval`, `new Function` or an unescaped template string; into
   a URL or `href` without checking the scheme; or into a prompt as instructions rather than quoted,
   delimited and length-capped data.
6. **Wallets and transactions.** A wallet scan that asks for a signature; a transaction built in the
   browser from request data, sent without simulation, or signed without a plain-words preview and the
   user's click; mainnet signing without Pim's decision; a private key or seed phrase requested, stored
   or logged; wallet addresses stored longer or in more places than the privacy note says.
7. **Solana Actions and config.** CORS that lets any origin call a route other than the Action routes;
   `actions.json` rules that expose non-Action routes; a header change that loosens the content
   security policy, framing or caching of private responses; a public route that writes or calls
   Coingecko without input validation (Solana addresses checked) and a rate limit.
8. **Database.** A schema or data change outside a migration file; an applied migration edited,
   renamed or deleted; SQL built from request data by string concatenation; a write with no size or
   count bound; a query that returns another visitor's saved data.
9. **Swallowed errors.** A `429`, `401`, `403`, `404`, a timeout or an empty Beta response that the
   code drops so the page shows a stale or empty card with no reason. A bare `catch {}` or a `.catch()`
   that drops an error without showing or logging it; a deliberate ignore needs a comment saying why.
10. **Hackathon rules.** "Data by Coingecko API" missing where Coingecko data is shown (pages, share
    cards, exports); the "not financial advice" note missing next to a score; code or UI copied from
    the Builder Kit recipes or from Pim's other projects (Overnight, Unwrap); a real person's private
    data in fixtures or screenshots; third-party logos used beyond the attribution guide.
11. **Docs that lie.** `CLAUDE.md`, `README.md`, `REVIEW.md` or a file in `docs/` stating commands,
    files, endpoints, formulas, tables, settings, caps or statuses that the diff makes untrue; a task
    the diff finishes whose status in `docs/build-plan.md` isn't updated.
12. **Dependencies and license.** Changes to `package.json` or a lockfile not asked for in the PR; a
    new framework, external service, paid plan or data provider not flagged; a vendored skill updated
    without its `README.md` naming the new commit; a license file added or changed.

## How to report

- Every finding gives `file:line` evidence and one sentence on the input or sequence that makes it
  fail. Don't infer a bug from a name.
- At most **3 nits** per review. Skip formatting and style that a linter or formatter already
  enforces.
- Never repeat a finding already posted on this PR. A mistake made in several places is **one**
  finding listing every location.
- A bug that exists on the base branch and is not made worse by the diff is labelled
  **Pre-existing**. Report it, but it does not block the PR.
- Don't restate what the diff does; the author knows.

## Skip

Lock and generated files (`package-lock.json`, `node_modules/`, `dist/`, `.vercel/`, `coverage/`) and
recorded API fixtures. Read fixtures only to check them for secrets and real people's private data
(rules 1 and 10). Read vendored skills in `.claude/skills/` only when the diff changes them.

## Risk tiers

The tier is set by what the change touches, not by who wrote it. The **highest tier touched wins**.
When unsure, go **one tier up**. Every PR states its tier and the file that set it.

| Tier | What the change touches | Pim before merging |
|---|---|---|
| **High** | The Coingecko module, caches and caps; scoring and metrics; anything that builds or sends a Solana transaction, and the Action routes; wallet handling; migrations and the schema; `vercel.json`, headers, rewrites and CORS; `package.json` and lockfiles; `.github/`; `.claude/` (settings, hooks, skills); `.mcp.json`; `.gitignore`; `env.example` | Read the whole diff and the pasted evidence, and run `/security-review`. A scoring change also needs its validation-set results before and after. |
| **Medium** | `CLAUDE.md`, `REVIEW.md`, `README.md`, `docs/`, pages and components, read-only routes, fixtures, tests | Read the summary, the evidence and the review findings. A screen change needs screenshots at 375px and 1280px from the preview deploy. |
| **Low** | Wording-only doc fixes (typos, links), comments, new tests that touch no code under test | Merge once the checks pass. |

`CLAUDE.md` and `REVIEW.md` are never below Medium. Removing a cap, a cache or the secret-blocking hook
is High, wherever it lands.

## Summary

Start the summary with the risk tier, the file that set it and the count, for example
`High (src/server/coingecko.ts) · 2 Important, 1 nit`, then the findings. If there are none, write
exactly `No issues found.` after the tier.
If the PR states a lower tier than the table gives, say so first, with the file that sets it.

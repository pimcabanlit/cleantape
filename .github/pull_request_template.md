## Summary

<!-- What changed and why, with a link to the conversation or issue that asked for it.
     Name the build-plan task when there is one (for example: Phase 2, task 3). -->

## Testing

<!-- Pasted evidence, not "it works": the commands and their output, and links. -->

- [ ] The repo's checks (`npm run check` once it exists, and the hook's self-test), with output
- [ ] The preview deploy builds; link:
- [ ] A screen change: screenshots at 375px and 1280px from the preview deploy
- [ ] A scoring or metric change: results on the validation set (`docs/validation.md`), before and after
- [ ] A Coingecko call added or changed: the endpoint's docs page, its cache time, and calls per scan
- [ ] A Solana transaction or Action change: tested on devnet and in the Blinks Inspector, with links

## Risk

<!-- The tier from REVIEW.md (Low, Medium or High) and the file that sets it.
     The highest tier touched wins; when unsure, go one tier up. -->

**Tier:**

- [ ] High tier only: `/security-review` run, and every finding answered below
- [ ] No key, token or secret in the diff, fixtures or screenshots (gitleaks passes)
- [ ] Nothing here deploys to production, changes an environment variable, signs on mainnet or resets
      the database without Pim's go-ahead

## How to revert

<!-- Usually "revert this PR", plus anything extra: a corrective migration (applied migrations are
     never edited or deleted), an environment variable to restore, a key to rotate. -->

## Review findings

- [ ] Every review finding (the AI reviewer, `/security-review`, Pim) is fixed, or answered with a reason

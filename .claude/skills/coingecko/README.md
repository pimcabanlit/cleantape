# Where this skill comes from

A copy of CoinGecko's official Agent Skill from https://github.com/coingecko/skills (MIT License,
`LICENSE` here), commit `84fb359ffd4667aa2a772fe3725e03bc586b7592`, copied Dec 6, 2026. Only
`SKILL.md` and `LICENSE` are copied.

- Vendored instead of `npx skills add coingecko/skills -g -y` so it loads in cloud threads and on
  every machine without a global install.
- Checked before committing: instructions only, no scripts. It tells agents to read the live docs at
  docs.coingecko.com, to send the API key only to `api.coingecko.com` or `pro-api.coingecko.com`, and
  never to state market figures from memory.
- To update it, copy `SKILL.md` again from a newer commit, read the diff (High tier, `REVIEW.md`), and
  change the commit above.

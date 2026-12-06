# Where this skill comes from

A copy of the Solana Foundation's `solana-dev` skill from
https://github.com/solana-foundation/solana-dev-skill (MIT License, `LICENSE` here), commit
`a21c280e4e4175a496169fd8c63660da1ccf724d` (skill version 2.9.0), folder `skills/solana-dev/`,
copied Dec 6, 2026.

- Vendored at project level (what its `install.sh --project` does) so it loads in cloud threads.
- Checked before committing: Markdown references only, no scripts. Some references suggest
  `curl -sL https://run.surfpool.run/ | bash` to install Surfpool; CleanTape doesn't need Surfpool, so
  don't run it without Pim's go-ahead.
- It recommends `@solana/kit` 8 with `@solana/kit-plugin-wallet` and `@solana/react`, and says not to
  use `@solana/wallet-adapter-*` for new work. Follow it.
- To update it, copy the folder again from a newer commit, read the diff (High tier, `REVIEW.md`), and
  change the commit above.

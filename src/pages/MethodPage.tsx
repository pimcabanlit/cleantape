import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Panel } from '../components/Panel';
import { usePageTitle } from '../usePageTitle';
import { page } from '../theme/theme';

/** Method (`/method`): what each answer measures, and the privacy note. The scorecard comes in Phase 3. */
export function MethodPage() {
  usePageTitle('Method');
  return (
    <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
      <Typography variant="h1" sx={{ maxWidth: 820, mb: 2 }}>
        Two plain answers, each with its window and its evidence
      </Typography>
      <Typography sx={{ maxWidth: 680, mb: 4 }}>
        CleanTape reads CoinGecko's onchain data for a Solana token and answers two questions. Every number comes from
        code, every answer links to the trades, wallets and pools behind it, and nothing says buy or sell.
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, mb: 6 }}>
        <Panel>
          <Typography variant="h2" sx={{ mb: 1.5 }}>
            Is this activity real?
          </Typography>
          <Typography>
            From the main pool's own counts over matching windows and a sample of its latest trades: trades per trader,
            the average trade, how much of the sample came from the five busiest wallets, how much was under $5, and
            wallets that buy and sell in near-equal amounts. Answers: mostly a few wallets, mixed, or spread across many
            traders.
          </Typography>
        </Panel>
        <Panel>
          <Typography variant="h2" sx={{ mb: 1.5 }}>
            Could the pools absorb the big holders leaving?
          </Typography>
          <Typography>
            The top 40 holders, with pools and liquidity accounts taken out, against the depth of every pool the token
            trades in. Wallets that didn't buy on the market are shown apart, because CleanTape can't tell a lock, a
            treasury or an exchange from a seller. Answers: thin, tight or deep.
          </Typography>
        </Panel>
      </Box>
      <Typography variant="h2" id="privacy" sx={{ mb: 1.5, scrollMarginTop: 24 }}>
        What CleanTape keeps
      </Typography>
      <Box component="ul" sx={{ maxWidth: 680, pl: 2.5, m: 0, '& li': { mb: 1 } }}>
        <Typography component="li">No account, and no email.</Typography>
        <Typography component="li">A random visitor ID in a cookie counts today's checks, and is kept for a day.</Typography>
        <Typography component="li">
          A wallet address you check is used to read its holdings from CoinGecko, kept only under a one-way hash for 10
          minutes, then deleted. It is not logged or shared.
        </Typography>
        <Typography component="li">
          Connecting a wallet shares only its public address. CleanTape never asks you to sign anything, and never asks
          for a private key or a seed phrase.
        </Typography>
      </Box>
    </Box>
  );
}

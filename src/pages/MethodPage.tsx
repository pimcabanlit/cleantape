import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Panel } from '../components/Panel';
import { ForwardTest } from '../components/ForwardTest';
import { Scorecard } from '../components/Scorecard';
import { usePageTitle } from '../usePageTitle';
import { page } from '../theme/theme';
import { layout } from '../theme/tokens';

const DOCS = 'https://github.com/pimcabanlit/cleantape/blob/main/docs';

/** Method (`/method`): what each answer measures, the validation set's scorecard, the forward test, and the privacy note. */
export function MethodPage() {
  usePageTitle('Method');
  return (
    <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
      <Typography variant="h1" sx={{ maxWidth: 820, mb: 2 }}>
        Two plain answers, each with its window and its evidence
      </Typography>
      <Typography sx={{ mb: 4 }}>
        CleanTape reads CoinGecko's onchain data for a Solana token and answers two questions. Every number comes from code, every answer links to the
        trades, wallets and pools behind it, and nothing says buy or sell.
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, mb: 6 }}>
        <Panel>
          <Typography variant="h2" sx={{ mb: 1.5 }}>
            Is this activity real?
          </Typography>
          <Typography>
            From the main pool's own counts over matching windows and a sample of its latest trades: trades per trader, the average trade, how much of
            the sample came from the five busiest wallets, and how much was under $5. On an established market, wallets that buy and sell in
            near-equal amounts and wallets that cut one order into many one-way trades are set aside and named. Answers: mostly a few wallets, mixed,
            or spread across many traders.
          </Typography>
        </Panel>
        <Panel>
          <Typography variant="h2" sx={{ mb: 1.5 }}>
            Could the pools absorb the big holders leaving?
          </Typography>
          <Typography>
            The top 40 holders, with pools and liquidity accounts taken out, against the depth of every pool the token trades in. Wallets that didn't
            buy on the market are shown apart, because CleanTape can't tell a lock, a treasury or an exchange from a seller. Answers: thin, tight or
            deep.
          </Typography>
        </Panel>
      </Box>
      <Scorecard />
      <Typography sx={{ mb: 6 }}>
        Every formula, the CoinGecko fields it reads, its known false positives and each cut-off with the reason it was set:{' '}
        <Link href={`${DOCS}/methodology.md`}>the methodology</Link>. The full results, with each token's evidence:{' '}
        <Link href={`${DOCS}/validation.md`}>the validation set</Link>.
      </Typography>
      <ForwardTest />
      <Typography variant="h2" id="privacy" sx={{ mb: 1.5, scrollMarginTop: 24 }}>
        What CleanTape keeps
      </Typography>
      <Box component="ul" sx={{ maxWidth: layout.measure, paddingInlineStart: 2.5, m: 0, '& li': { mb: 1 } }}>
        <Typography component="li">No account, and no email.</Typography>
        <Typography component="li">A random visitor ID in a cookie counts today's checks, and is kept for a day.</Typography>
        <Typography component="li">
          Page views are counted with Vercel Web Analytics, which sets no cookie and keeps no IP address. It records the page, the site you came
          from, your country, and your browser and device type.
        </Typography>
        <Typography component="li">
          A wallet address you check is used to read its holdings from CoinGecko, kept only under a one-way hash for 10 minutes, then deleted. It is
          not logged or shared.
        </Typography>
        <Typography component="li">
          Connecting a wallet shares only its public address. CleanTape never asks you to sign anything, and never asks for a private key or a seed
          phrase.
        </Typography>
      </Box>
    </Box>
  );
}

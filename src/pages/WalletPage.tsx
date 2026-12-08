import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Suspense, lazy } from 'react';
import { Notice } from '../components/Notice';
import { Panel } from '../components/Panel';
import { usePageTitle } from '../usePageTitle';
import { page } from '../theme/theme';
import { colour } from '../theme/tokens';

function LockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flex: 'none' }}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

const ConnectWallet = lazy(() => import('../components/ConnectWallet'));

/** The wallet check (`/wallet`). Placeholder until Phase 4, task 3, except the read-only connect (spike 8). */
export function WalletPage() {
  usePageTitle('Wallet check');
  return (
    <>
      <Notice>Placeholder: the wallet check is built in Phase 4. A wallet can be connected read-only, but nothing reads its holdings yet.</Notice>
      <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
        <Typography variant="h1" sx={{ maxWidth: 820, mb: 3 }}>
          How much of a wallet sits in tokens with concentrated trading or a thin exit?
        </Typography>
        <Box
          sx={{
            display: 'flex',
            gap: 1.5,
            alignItems: 'center',
            maxWidth: 744,
            mb: 4,
            p: 2,
            borderRadius: 2,
            color: colour.ink,
            backgroundColor: 'rgba(97,254,195,.18)',
          }}
        >
          <LockIcon />
          <Typography component="p" sx={{ color: 'inherit', m: 0 }}>
            Read-only: nothing to sign, no private key, no seed phrase.
          </Typography>
        </Box>
        <Panel sx={{ maxWidth: 744, mb: 2 }}>
          <Typography variant="h2" sx={{ fontSize: 20, mb: 1.5 }}>
            Connect a wallet (read-only)
          </Typography>
          <Suspense fallback={<Typography component="p" sx={{ m: 0 }}>Looking for wallets in this browser…</Typography>}>
            <ConnectWallet />
          </Suspense>
        </Panel>
        <Panel dashed sx={{ maxWidth: 744 }}>
          <Typography>Pasting an address, checking a connected wallet and the sample wallet arrive with the wallet check.</Typography>
        </Panel>
      </Box>
    </>
  );
}

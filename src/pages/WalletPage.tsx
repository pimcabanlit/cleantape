// The wallet check (`/wallet`, look-and-feel.md, The wallet check): the question as the title, read-only
// said before any button, then an address pasted, a wallet connected read-only or the sample wallet. The
// result: two area-true circles filled to the share of the wallet's value in tokens with concentrated
// trading and with a thin exit, the line saying what was counted, then each token with its two answers,
// and the privacy note. The address stays in this page's memory: never in its URL.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Suspense, lazy, useCallback, useId, useState, type FormEvent } from 'react';
import { Link as RouterLink } from 'react-router';
import { isAddress, shortAddress } from '../../shared/validate';
import { SAMPLE_WALLET, SAMPLE_WALLET_NOTE, type WalletView } from '../../shared/wallet';
import { pct, usd } from '../check/words';
import { Panel } from '../components/Panel';
import { TapeRows } from '../components/tape/TapeRows';
import { page } from '../theme/theme';
import { colour, font, radius } from '../theme/tokens';
import { usePageTitle } from '../usePageTitle';
import { useWalletCheck } from '../wallet/useWalletCheck';
import { asTapeRow, coverageLine, NOT_REACHED, PRIVACY, shareFigures, walletFinding } from '../wallet/words';

const ConnectWallet = lazy(() => import('../components/ConnectWallet'));

function LockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flex: 'none' }}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

/** A circle whose filled area is the share: the dashed ring is the whole counted value. */
function ShareCircle({ share }: { share: number }) {
  const R = 46;
  const r = R * Math.sqrt(Math.min(1, Math.max(0, share)));
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" focusable="false" style={{ flex: 'none' }}>
      <circle cx="48" cy="48" r={R} fill="none" stroke={colour.few} strokeOpacity={0.7} strokeWidth="2" strokeDasharray="5 4" />
      {r > 0 && <circle cx="48" cy={48 + R - r} r={r} fill={colour.few} />}
    </svg>
  );
}

function Result({ view, onAgain }: { view: WalletView; onAgain: () => void }) {
  const rows = view.rows.map(asTapeRow);
  const values = new Map(view.rows.map((r) => [r.mint, r]));
  return (
    <Box component="section" aria-labelledby="wallet-result" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Panel sx={{ maxWidth: 860, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Typography variant="label" component="p" sx={{ m: 0 }}>
          {view.sample ? "The sample wallet, an exchange's public wallet · " : ''}Holdings read at{' '}
          {new Date(view.readAt).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Typography>
        <Typography id="wallet-result" variant="h2" sx={{ m: 0, fontSize: { xs: 24, md: 28 } }}>
          {walletFinding(view)}
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            gap: 2.5,
          }}
        >
          {shareFigures(view).map((f) => (
            <Box key={f.key} sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <ShareCircle share={f.share} />
              <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                <Typography variant="figureL" sx={{ color: colour.ink }}>
                  {pct(f.share)}
                </Typography>
                <Typography variant="body2">{f.words}</Typography>
              </Box>
            </Box>
          ))}
        </Box>
        <Typography variant="body2" sx={{ color: colour.faint, m: 0 }}>
          The circles fill to each share by area. {coverageLine(view)}
        </Typography>
        {view.notice && (
          <Box
            role="status"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 1.5,
              alignItems: 'center',
              border: `2px solid ${colour.mixed}`,
              borderRadius: `${radius.control}px`,
              p: 1.5,
            }}
          >
            <Typography sx={{ color: colour.mixed, m: 0, flex: '1 1 280px' }}>{view.notice.message}</Typography>
            {(view.notice.code === 'time' || view.notice.code === 'unreachable') && (
              <Button variant="contained" onClick={onAgain}>
                Check again
              </Button>
            )}
          </Box>
        )}
      </Panel>
      {rows.length > 0 && (
        <Box component="section" aria-labelledby="wallet-tokens" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography id="wallet-tokens" variant="h2" sx={{ fontSize: 22, m: 0 }}>
            The tokens checked, largest first
          </Typography>
          <TapeRows
            rows={rows}
            notReached={NOT_REACHED}
            figure={(row) => {
              const held = values.get(row.mint)!;
              return (
                <>
                  <Typography variant="figureM">{usd(held.valueUsd)}</Typography>
                  <Typography variant="label">{pct(held.share)} of the value counted</Typography>
                </>
              );
            }}
          />
        </Box>
      )}
      <Typography variant="body2" sx={{ m: 0 }}>
        Labels are CleanTape's own reading of public data, not CoinGecko's, and not financial advice.{' '}
        <Link component={RouterLink} to="/method">
          How they are computed
        </Link>
        .
      </Typography>
    </Box>
  );
}

/** The wallet check (`/wallet`). */
export function WalletPage() {
  usePageTitle('Wallet check');
  const id = useId();
  const { state, check } = useWalletCheck();
  const [value, setValue] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [connected, setConnected] = useState<string | null>(null);
  const onAddress = useCallback((address: string | null) => setConnected(address), []);
  const busy = state.status === 'loading';

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const address = value.trim();
    // Refused here before any request; the route refuses it again.
    if (!isAddress(address)) {
      setMessage(
        address
          ? "That isn't a Solana wallet address. It is 32 to 44 letters and digits, with no 0, O, I or l."
          : 'Paste a Solana wallet address to check.',
      );
      return;
    }
    setMessage(null);
    void check(address);
  }

  const buttonSx = {
    color: colour.ink,
    borderColor: colour.guide,
    minHeight: 48,
    '&:hover': { borderColor: colour.ink, backgroundColor: colour.panel },
  };

  return (
    <Box sx={{ ...page, pt: { xs: 4, md: 8 }, pb: 6 }}>
      <Box sx={{ maxWidth: 860 }}>
        <Typography variant="h1" sx={{ mb: 3 }}>
          How much of a wallet sits in tokens with{' '}
          <Box component="span" sx={{ color: colour.few }}>
            concentrated trading
          </Box>{' '}
          or a{' '}
          <Box component="span" sx={{ color: colour.few }}>
            thin exit
          </Box>
          ?
        </Typography>
        <Box
          sx={{
            display: 'flex',
            gap: 1.5,
            alignItems: 'center',
            mb: 4,
            p: 2,
            borderRadius: 2,
            color: colour.ink,
            backgroundColor: 'rgba(97,254,195,.18)',
          }}
        >
          <LockIcon />
          <Typography component="p" sx={{ color: 'inherit', m: 0 }}>
            Read-only: CleanTape reads the public address. Nothing to sign, no private key, no seed phrase.
          </Typography>
        </Box>

        <Box component="form" onSubmit={onSubmit} noValidate sx={{ mb: 2 }}>
          <Box component="label" htmlFor={id} sx={{ display: 'block', mb: 1 }}>
            <Typography variant="label" sx={{ color: colour.ink, fontWeight: 500 }}>
              Solana wallet address
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              flexWrap: { xs: 'wrap', sm: 'nowrap' },
            }}
          >
            <Box
              component="input"
              id={id}
              value={value}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
              placeholder="Paste an address"
              autoComplete="off"
              spellCheck={false}
              maxLength={64}
              aria-describedby={message ? `${id}-msg` : undefined}
              sx={{
                flex: '1 1 260px',
                minWidth: 0,
                height: 52,
                px: 2,
                fontFamily: font.mono,
                fontSize: 15,
                color: colour.ink,
                backgroundColor: 'rgba(15,12,41,.55)',
                border: `1px solid ${colour.guide}`,
                borderRadius: `${radius.control}px`,
                '&::placeholder': { color: colour.faint, opacity: 1 },
              }}
            />
            <Button type="submit" variant="contained" disabled={busy} sx={{ flex: { xs: '1 1 100%', sm: 'none' }, minHeight: 52 }}>
              Check
            </Button>
          </Box>
          {message && (
            <Typography id={`${id}-msg`} role="status" variant="body2" sx={{ mt: 1 }}>
              {message}
            </Typography>
          )}
        </Box>

        <Panel sx={{ mb: 2 }}>
          <Typography variant="h2" sx={{ fontSize: 20, mb: 1.5 }}>
            Or connect a wallet (read-only)
          </Typography>
          <Suspense
            fallback={
              <Typography component="p" sx={{ m: 0 }}>
                Looking for wallets in this browser…
              </Typography>
            }
          >
            <ConnectWallet onAddress={onAddress} />
          </Suspense>
          {connected && (
            <Button variant="contained" disabled={busy} onClick={() => void check(connected)} sx={{ mt: 1.5, minHeight: 48 }}>
              Check the connected wallet
            </Button>
          )}
        </Panel>
        {SAMPLE_WALLET && (
          <Box sx={{ mb: 4 }}>
            <Button variant="outlined" disabled={busy} onClick={() => void check(SAMPLE_WALLET!)} sx={buttonSx}>
              Use the sample wallet
            </Button>
            <Typography variant="body2" component="p" sx={{ mt: 1, mb: 0, color: 'text.secondary' }}>
              {SAMPLE_WALLET_NOTE}{' '}
              <Link href={`https://solscan.io/account/${SAMPLE_WALLET}`} target="_blank" rel="noopener noreferrer">
                See it on Solscan
              </Link>
            </Typography>
          </Box>
        )}
      </Box>

      <Box aria-live="polite" sx={{ mt: 4 }}>
        {state.status === 'loading' && (
          <Panel dashed>
            <Typography sx={{ m: 0 }}>
              Reading the holdings of {shortAddress(state.address)} and checking up to 10 of its tokens. A first check can take up to a minute.
            </Typography>
          </Panel>
        )}
        {state.status === 'problem' && (
          <Panel dashed>
            <Typography sx={{ m: 0 }}>{state.problem.message}</Typography>
          </Panel>
        )}
        {state.status === 'ok' && <Result view={state.view} onAgain={() => void check(state.address)} />}
      </Box>

      <Typography variant="body2" sx={{ mt: 4, maxWidth: 860, color: colour.faint }}>
        {PRIVACY}
      </Typography>
    </Box>
  );
}

// Record each forward-test lock's SHA-256 in a Solana memo (docs/forward-test.md, Locks on Solana).
// Local development only (`npm run dev`, then /dev/lock-memo): src/App.tsx adds the route only when Vite
// runs in dev mode, so the site never carries this page or its signing client.
//
// For each lock file in forward-test/, the page hashes the file's exact text in the browser, shows the
// memo it would post, and checks it first: the transaction is planned against mainnet, which simulates
// it, and the wallet's balance is read. Only then can Pim click "Sign and post", and the wallet asks again
// before it signs. Nothing moves but the network fee. Nothing is stored; the signatures are copied into
// docs/forward-test.md by hand.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { getAddMemoInstruction } from '@solana-program/memo';
import { lamports } from '@solana/kit';
import { useConnect, useConnectedWallet, useDisconnect, useWallets, WalletReadyGate } from '@solana/kit-plugin-wallet/react';
import { useEffect, useState } from 'react';
import { LOCK_FILE, lockMemo, sha256Hex, solscanTx } from '../../shared/lock-memo';
import { Panel } from '../components/Panel';
import { colour, font } from '../theme/tokens';
import { page } from '../theme/theme';
import { memoClient } from './memoClient';

const FILES = import.meta.glob('../../forward-test/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Each lock's day and exact text, oldest first. */
const LOCKS = Object.entries(FILES)
  .map(([path, text]) => ({ day: path.split('/').pop()!.replace(/\.json$/, ''), text }))
  .filter((l) => LOCK_FILE.test(l.day))
  .sort((a, b) => a.day.localeCompare(b.day));

const BASE_FEE = 5000n; // lamports per signature, Solana's base fee
const sol = (n: bigint) => `${(Number(n) / 1e9).toFixed(6)} SOL`;

type Step =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'checked'; balance: bigint }
  | { kind: 'sending' }
  | { kind: 'posted'; signature: string }
  | { kind: 'failed'; message: string };

function LockRow({ day, text, payer }: { day: string; text: string; payer: string }) {
  const [hash, setHash] = useState<string | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'idle' });

  useEffect(() => {
    void sha256Hex(text).then(setHash);
  }, [text]);

  const memo = hash ? lockMemo(day, hash) : null;
  const instruction = () => getAddMemoInstruction({ memo: memo! });

  async function check() {
    setStep({ kind: 'checking' });
    try {
      // Planning estimates the transaction's compute by simulating it on mainnet: a memo that would fail
      // (an empty wallet, a bad instruction) fails here, before the wallet is asked anything.
      await memoClient.planTransaction([instruction()]);
      const { value } = await memoClient.rpc.getBalance(memoClient.payer.address).send();
      setStep({ kind: 'checked', balance: BigInt(value) });
    } catch (e) {
      setStep({ kind: 'failed', message: (e as Error).message });
    }
  }

  async function post() {
    setStep({ kind: 'sending' });
    try {
      const result = await memoClient.sendTransaction([instruction()]);
      setStep({ kind: 'posted', signature: String(result.context.signature) });
    } catch (e) {
      setStep({ kind: 'failed', message: (e as Error).message });
    }
  }

  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography variant="h2" sx={{ fontSize: 22 }}>
        Lock of {day}
      </Typography>
      <Typography variant="body2" component="p">
        SHA-256 of forward-test/{day}.json, hashed in this browser:{' '}
        <Box component="span" sx={{ fontFamily: font.mono, color: colour.ink, wordBreak: 'break-all' }}>
          {hash ?? '…'}
        </Box>
      </Typography>
      {memo && (
        <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '160px 1fr' }, gap: '4px 16px' }}>
          <dt>Network</dt>
          <dd style={{ margin: 0 }}>Solana mainnet</dd>
          <dt>Signs and pays</dt>
          <dd style={{ margin: 0, fontFamily: font.mono, wordBreak: 'break-all' }}>{payer}</dd>
          <dt>Fee</dt>
          <dd style={{ margin: 0 }}>{sol(lamports(BASE_FEE))}; nothing else moves</dd>
          <dt>Memo</dt>
          <dd style={{ margin: 0, fontFamily: font.mono, wordBreak: 'break-all', color: colour.ink }}>{memo}</dd>
        </Box>
      )}
      {step.kind === 'idle' && (
        <Button variant="outlined" onClick={() => void check()} disabled={!memo} sx={{ alignSelf: 'flex-start' }}>
          Check this memo
        </Button>
      )}
      {step.kind === 'checking' && <Typography role="status">Simulating on mainnet…</Typography>}
      {step.kind === 'checked' && (
        <>
          <Typography role="status">
            The simulation passed. The wallet holds {sol(step.balance)}; this memo costs {sol(BASE_FEE)}.
          </Typography>
          <Button variant="contained" onClick={() => void post()} sx={{ alignSelf: 'flex-start' }}>
            Sign and post this memo
          </Button>
        </>
      )}
      {step.kind === 'sending' && <Typography role="status">Waiting for the wallet, then for the network…</Typography>}
      {step.kind === 'posted' && (
        <Typography role="status">
          Posted. Copy this signature into the thread:{' '}
          <Box component="span" sx={{ fontFamily: font.mono, color: colour.ink, wordBreak: 'break-all' }}>
            {step.signature}
          </Box>{' '}
          (
          <Link href={solscanTx(step.signature)} target="_blank" rel="noopener noreferrer">
            Solscan
          </Link>
          )
        </Typography>
      )}
      {step.kind === 'failed' && (
        <>
          <Typography role="alert" sx={{ color: colour.mixed }}>
            Not posted: {step.message}
          </Typography>
          <Button variant="outlined" onClick={() => setStep({ kind: 'idle' })} sx={{ alignSelf: 'flex-start' }}>
            Start again
          </Button>
        </>
      )}
    </Panel>
  );
}

function Wallet() {
  const wallets = useWallets(memoClient);
  const connected = useConnectedWallet(memoClient);
  const connect = useConnect(memoClient);
  const disconnect = useDisconnect(memoClient);

  if (!connected) {
    if (wallets.length === 0) return <Typography>No Solana wallet was found in this browser.</Typography>;
    return (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {wallets.map((w) => (
          <Button key={w.name} variant="contained" onClick={() => connect.dispatch(w)} disabled={connect.isRunning}>
            Connect {w.name}
          </Button>
        ))}
      </Box>
    );
  }
  const payer = String(connected.account.address);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Typography sx={{ m: 0 }}>
          Connected: <Box component="span" sx={{ fontFamily: font.mono, color: colour.ink, wordBreak: 'break-all' }}>{payer}</Box>
        </Typography>
        <Button variant="outlined" onClick={() => disconnect.dispatch()}>
          Disconnect
        </Button>
      </Box>
      {LOCKS.map((l) => (
        <LockRow key={l.day} day={l.day} text={l.text} payer={payer} />
      ))}
    </Box>
  );
}

export function LockMemoPage() {
  return (
    <Box sx={{ ...page, pt: { xs: 4, md: 7 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="label" component="p">
        Local only · not part of the site
      </Typography>
      <Typography variant="h1">Record the forward test's locks on Solana</Typography>
      <Typography sx={{ maxWidth: 760 }}>
        Each memo puts a lock's SHA-256 on Solana with the network's own time, so anyone can check that the
        day's calls existed before their 72 hours ran out. Each one is checked first, then signed only when you
        click and your wallet confirms.
      </Typography>
      <WalletReadyGate client={memoClient} fallback={<Typography>Looking for wallets…</Typography>}>
        <Wallet />
      </WalletReadyGate>
    </Box>
  );
}

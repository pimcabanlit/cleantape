// Connect a Solana wallet read-only and read its address (build plan, spike 8; look-and-feel.md, the
// wallet check). Loaded lazily by the wallet page, so no other page carries the wallet code.
//
// Wallet names come from browser extensions, so they are rendered as text only (React escapes them) and
// their icons are not shown. Nothing here signs, calls an RPC or sends the address anywhere: the wallet
// check reads it when the visitor asks for a check (Phase 4, task 3).
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useEffect } from 'react';
import {
  WalletReadyGate,
  useConnect,
  useConnectedWallet,
  useDisconnect,
  useWallets,
} from '@solana/kit-plugin-wallet/react';
import { walletClient } from '../wallet/client';
import { colour } from '../theme/tokens';

// One filled button per path (look-and-feel.md, Components: Buttons): connecting is a step toward the
// wallet page's Check, so its buttons are outlined (the theme's outlined look).

function Picker({ onAddress }: { onAddress?: (address: string | null) => void }) {
  const wallets = useWallets(walletClient);
  const connected = useConnectedWallet(walletClient);
  const connect = useConnect(walletClient);
  const disconnect = useDisconnect(walletClient);
  const address = connected ? String(connected.account.address) : null;

  useEffect(() => {
    onAddress?.(address);
  }, [address, onAddress]);

  if (connected && address) {
    return (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Typography component="p" sx={{ m: 0 }}>
          Connected read-only:{' '}
          <Box component="span" sx={{ typography: 'mono', color: colour.ink, wordBreak: 'break-all' }}>
            {address}
          </Box>
        </Typography>
        <Button
          variant="outlined"
          onClick={() => disconnect.dispatch()}
          disabled={disconnect.isRunning}
        >
          Disconnect
        </Button>
      </Box>
    );
  }

  if (wallets.length === 0) {
    return (
      <Typography component="p" sx={{ m: 0 }}>
        No Solana wallet was found in this browser. Paste an address instead.
      </Typography>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {wallets.map((wallet) => (
          <Button
            key={wallet.name}
            variant="outlined"
            onClick={() => connect.dispatch(wallet)}
            disabled={connect.isRunning}
          >
            Connect {wallet.name} (read-only)
          </Button>
        ))}
      </Box>
      {connect.error ? (
        <Typography component="p" role="status" sx={{ mt: 1.5, mb: 0, color: colour.soft }}>
          The wallet didn’t connect. You can try again, or paste the address instead.
        </Typography>
      ) : null}
    </Box>
  );
}

/** "Connect a wallet (read-only)": lists the browser's Solana wallets and shows the connected address. */
export default function ConnectWallet({ onAddress }: { onAddress?: (address: string | null) => void }) {
  return (
    <WalletReadyGate
      client={walletClient}
      fallback={<Typography component="p" sx={{ m: 0 }}>Looking for wallets in this browser…</Typography>}
    >
      <Picker onAddress={onAddress} />
    </WalletReadyGate>
  );
}

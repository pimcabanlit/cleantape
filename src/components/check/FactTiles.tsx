// The fact tiles under the answers (look-and-feel.md, Components: Fact tile): the token's age and market,
// CoinGecko's own anomalous-trade flag, and the exit pool's locked liquidity and holder growth.
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import type { ActivityContext, CheckView } from '../../../shared/check';
import type { ActivitySignals } from '../../../server/checks/activity';
import type { ExitSignals } from '../../../server/checks/exit';
import { count, pct, usd } from '../../check/words';
import { AnswerPill } from '../AnswerPill';
import { Panel } from '../Panel';

function Tile({ label, value, children }: { label: string; value: ReactNode; children: ReactNode }) {
  return (
    <Panel sx={{ p: { xs: 2.5, md: 2.5 } }}>
      <Typography variant="label" component="p" sx={{ mb: 0.75 }}>
        {label}
      </Typography>
      <Box sx={{ mb: 0.75 }}>{value}</Box>
      <Typography variant="body2">{children}</Typography>
    </Panel>
  );
}

const none = (words: string) => <AnswerPill kind="none">{words}</AnswerPill>;

export function FactTiles({ activity, exit }: { activity?: CheckView; exit?: CheckView }) {
  const c = activity?.context as ActivityContext | undefined;
  const a = activity?.signals as ActivitySignals | undefined;
  const e = exit?.signals as ExitSignals | undefined;
  const tiles: ReactNode[] = [];

  if (c) {
    tiles.push(
      <Tile
        key="token"
        label="The token"
        value={
          <Typography variant="figureS">{c.age.days === null ? 'Age unknown' : `At least ${count(Math.floor(c.age.days))} days old`}</Typography>
        }
      >
        {c.age.from === 'launchpad' ? 'Dated by its launchpad graduation. ' : c.age.from === 'earliest_pool' ? 'Dated by its earliest pool. ' : ''}
        {c.established
          ? `An established market (${c.marketDepth === null ? 'listed on CoinGecko' : `${usd(c.marketDepth)} across its pools`}): busy market-making wallets are set aside.`
          : 'Not an established market yet, so every wallet counts.'}
      </Tile>,
    );
  }
  if (a) {
    tiles.push(
      <Tile
        key="anomalous"
        label="Anomalous trades in the sample"
        value={a.A8.value === null ? none('No sample') : <Typography variant="figureS">{pct(a.A8.value)}</Typography>}
      >
        CoinGecko's own flag on each trade, shown as it is.
      </Tile>,
    );
  }
  if (e) {
    const locked = e.E7.value;
    const growth = e.E9.value;
    tiles.push(
      <Tile
        key="pool"
        label="Locked liquidity in the exit pool"
        value={locked === null ? none('Not reported') : <Typography variant="figureS">{pct(locked)}</Typography>}
      >
        {locked === null ? 'CoinGecko gives no locked share for this pool.' : "Not proof of safety on its own: pools emptied by removals have still read 100%."}
        {growth !== null ? ` Holders ${growth >= 1 ? 'grew' : 'fell'} to ${growth.toFixed(2)}× their count 7 days ago.` : ''}
      </Tile>,
    );
  }
  if (!tiles.length) return null;
  return <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: `repeat(${tiles.length}, 1fr)` } }}>{tiles}</Box>;
}

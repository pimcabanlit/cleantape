// "Evidence and how this is computed" (look-and-feel.md, A token check): every wallet, trade, holder,
// pool and removal behind each answer, linked to Solscan, then what was read from CoinGecko and when,
// what CleanTape can't see, and a link to the formulas. Addresses are untrusted: shown in mono as text,
// linked only when they are base58.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import type { CheckView } from '../../../shared/check';
import { shortAddress } from '../../../shared/validate';
import { checkedAt, evidenceUrl, INPUT_WORDS, STATUS_WORDS, usd } from '../../check/words';
import { colour, layout, motionMs } from '../../theme/tokens';
import { dottedRule } from '../../theme/theme';
import type { Evidence } from '../../../server/checks/common';

const EXIT_POOL_WORDS = "The exit pool's data, with composition";

const KIND = { trade: 'Trade', wallet: 'Wallet', pool: 'Pool', event: 'Removal', holder: 'Holder' } as const;

function Item({ item }: { item: Evidence }) {
  const id = item.tx_hash ?? item.address ?? '';
  const url = evidenceUrl(item);
  const shown = shortAddress(id);
  return (
    <Box component="li" sx={{ mb: 0.75, overflowWrap: 'anywhere' }}>
      <Typography variant="body2" component="span">
        {KIND[item.kind]}{' '}
      </Typography>
      {url ? (
        <Link href={url} rel="noopener noreferrer" target="_blank" sx={{ typography: 'mono', color: colour.link }}>
          {shown}
        </Link>
      ) : (
        <Typography variant="mono">{shown}</Typography>
      )}
      <Typography variant="body2" component="span">
        {item.value_usd != null ? `, ${usd(item.value_usd)}` : ''}: {item.note}
      </Typography>
    </Box>
  );
}

function Read({ view }: { view: CheckView }) {
  return (
    <Box component="ul" sx={{ paddingInlineStart: 2.5, maxWidth: layout.measure, m: 0 }}>
      {Object.entries(view.coverage).map(([name, input]) => (
        <Typography component="li" variant="body2" key={name} sx={{ mb: 0.5 }}>
          {name === 'pool' && view.answer === 'exit' ? EXIT_POOL_WORDS : (INPUT_WORDS[name] ?? name)}: {STATUS_WORDS[input.status] ?? input.status}
          {input.freshness === 'stale' ? ', older data because CoinGecko was unreachable' : ''}
          {input.fetchedAt ? `, fetched ${checkedAt(input.fetchedAt)}` : ''}
          {input.pages && input.pages.length > 1 ? ` (${input.pages.length} pages)` : ''}
        </Typography>
      ))}
    </Box>
  );
}

const TITLES = { activity: 'Who is trading it', exit: 'Could the big holders get out' } as const;

export function EvidenceDrawer({ views, open, onToggle }: { views: CheckView[]; open: boolean; onToggle: (open: boolean) => void }) {
  return (
    <Box
      component="details"
      id="evidence"
      open={open}
      onToggle={(e) => onToggle((e.currentTarget as HTMLDetailsElement).open)}
      sx={{ backgroundColor: colour.panel, borderRadius: '16px', p: { xs: 2.5, md: 3.5 }, scrollMarginTop: 16 }}
    >
      {/* A chevron that turns when open, so the panel reads as something that opens (ui-guide usability,
          Shape): the flex layout hides the browser's own triangle. */}
      <Box
        component="summary"
        sx={{
          cursor: 'pointer',
          minHeight: 44,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          listStyle: 'none',
          '&::-webkit-details-marker': { display: 'none' },
          '& .chevron': { flex: 'none', color: colour.ink, transition: `transform ${motionMs}ms` },
          'details[open] > & .chevron': { transform: 'rotate(180deg)' },
        }}
      >
        <Typography variant="h3" component="h2" sx={{ display: 'inline' }}>
          Evidence and how this is computed
        </Typography>
        <svg className="chevron" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Box>
      {views.map((view) => (
        <Box key={view.answer} sx={{ borderTop: dottedRule, pt: 2, mt: 2 }}>
          <Typography variant="h3" component="h3" sx={{ mb: 1 }}>
            {TITLES[view.answer]}: the evidence
          </Typography>
          {view.evidence.length ? (
            <Box component="ul" sx={{ paddingInlineStart: 2.5, maxWidth: layout.measure, mt: 0 }}>
              {view.evidence.map((item, i) => (
                <Item key={`${item.kind}-${item.tx_hash ?? item.address}-${i}`} item={item} />
              ))}
            </Box>
          ) : (
            <Typography variant="body2">No evidence to link: the answer had too little data.</Typography>
          )}
          <Typography variant="subtitle" component="h3" sx={{ mt: 2, mb: 1 }}>
            What was read from CoinGecko
          </Typography>
          <Read view={view} />
        </Box>
      ))}
      <Box sx={{ borderTop: dottedRule, pt: 2, mt: 2 }}>
        <Typography variant="subtitle" component="h3" sx={{ mb: 1 }}>
          What CleanTape can't see
        </Typography>
        <Typography variant="body2" sx={{ mb: 1.5 }}>
          Who owns a wallet; whether a wallet that didn't buy on the market is locked, an exchange or a team; trades on
          other networks or on centralized exchanges; anything before the trade sample except through the pool's
          counts; the price impact of a real sell on a concentrated-liquidity pool; and anything CoinGecko doesn't track
          for a DEX.
        </Typography>
        <Typography variant="body2">
          Every formula and threshold is on{' '}
          <Link component={RouterLink} to="/method">
            the method page
          </Link>
          . Evidence links open on Solscan.
        </Typography>
      </Box>
    </Box>
  );
}

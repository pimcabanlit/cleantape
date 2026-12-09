// One row per token on the tape (look-and-feel.md, Components: Tape row): the symbol and short mint with
// its DEX, the two answers (label, pill, one line) and the trending pool's figure. A flex row that wraps,
// so at 375px it is a card with no table. The symbol links to the token's check, and the link covers the
// whole card.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router';
import type { TapeRow } from '../../../shared/tape';
import { shortAddress } from '../../../shared/validate';
import { CONFIDENCE_WORDS, count, usd } from '../../check/words';
import { rowLine, rowPill, rowTitle } from '../../tape/words';
import { colour, font, radius } from '../../theme/tokens';
import { AnswerPill } from '../AnswerPill';

const QUESTION = { activity: 'Who is trading it', exit: 'Could the big holders get out' } as const;

function AnswerColumn({ row, answer, notReached }: { row: TapeRow; answer: 'activity' | 'exit'; notReached?: string }) {
  const pill = rowPill(row, answer);
  const low = row[answer]?.confidence === 'low' && pill.kind === 'answer';
  return (
    <Box sx={{ flex: '1 1 250px', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.75 }}>
      <Typography variant="label">{QUESTION[answer]}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
        {pill.kind === 'answer' ? (
          <AnswerPill kind="answer" answer={pill.answer}>
            {pill.words}
          </AnswerPill>
        ) : (
          <AnswerPill kind="none">{pill.words}</AnswerPill>
        )}
        {low && <AnswerPill kind="confidence">{CONFIDENCE_WORDS.low}</AnswerPill>}
      </Box>
      <Typography variant="body2" sx={{ color: colour.soft, overflowWrap: 'anywhere' }}>
        {rowLine(row, answer, notReached)}
      </Typography>
    </Box>
  );
}

function Figure({ row }: { row: TapeRow }) {
  const volume = row.volume24hUsd !== null ? usd(row.volume24hUsd) : null;
  if (row.trades24h !== null) {
    return (
      <>
        <Typography variant="figureM">{count(row.trades24h)}</Typography>
        <Typography variant="label">trades in 24 h{volume ? ` · ${volume}` : ''}</Typography>
      </>
    );
  }
  return volume ? (
    <>
      <Typography variant="figureM">{volume}</Typography>
      <Typography variant="label">24 h volume</Typography>
    </>
  ) : null;
}

/**
 * `figure` replaces the trending pool's figure (the wallet check shows the holding's value instead), and
 * `notReached` the line for an answer not made yet.
 */
export function TapeRows({ rows, figure, notReached }: { rows: TapeRow[]; figure?: (row: TapeRow) => ReactNode; notReached?: string }) {
  return (
    <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {rows.map((row) => (
        <Box
          component="li"
          key={row.mint}
          sx={{
            position: 'relative',
            backgroundColor: colour.panel,
            borderRadius: `${radius.card}px`,
            p: { xs: 2, md: 2.5 },
            display: 'flex',
            flexWrap: 'wrap',
            gap: '14px 28px',
            alignItems: 'flex-start',
            '&:hover': { backgroundColor: colour.panelStrong },
            '&:focus-within': { outline: `2px solid ${colour.link}`, outlineOffset: 2 },
          }}
        >
          <Box sx={{ flex: '1 1 150px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <Link
              component={RouterLink}
              to={`/token/${row.mint}`}
              underline="none"
              sx={{
                color: colour.ink,
                fontWeight: 600,
                fontSize: 20,
                overflowWrap: 'anywhere',
                // The link covers the card; its own focus ring is drawn on the card (focus-within).
                '&::after': { content: '""', position: 'absolute', inset: 0, borderRadius: `${radius.card}px` },
                '&:focus-visible': { outline: 'none' },
              }}
            >
              {rowTitle(row)}
            </Link>
            <Typography component="span" sx={{ fontFamily: font.mono, fontSize: 13, color: colour.faint }}>
              {shortAddress(row.mint)}
              {row.dex ? ` · ${row.dex}` : ''}
            </Typography>
          </Box>
          <AnswerColumn row={row} answer="activity" notReached={notReached} />
          <AnswerColumn row={row} answer="exit" notReached={notReached} />
          <Box sx={{ flex: '0 1 170px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5 }}>
            {figure ? figure(row) : <Figure row={row} />}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

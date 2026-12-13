// One row per token on the tape (look-and-feel.md, Components: Tape row): the symbol and short mint with
// its DEX, the two answers (label, pill, one line) and the trending pool's figure. A flex row that wraps,
// so at 375px it is a card with no table. The symbol links to the token's check; a click anywhere else on
// the card follows the same link unless the visitor was selecting text, so the row's words and figures can
// still be copied (ui-guide interaction, Rule 11). The link stays the one keyboard stop.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import type { MouseEvent, ReactNode } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router';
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
  const navigate = useNavigate();
  const open = (event: MouseEvent, mint: string) => {
    // The link handles its own clicks; a drag that selected text is not a click on the card.
    if ((event.target as Element).closest('a') || window.getSelection()?.toString()) return;
    navigate(`/token/${mint}`);
  };
  return (
    <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {rows.map((row) => (
        <Box
          component="li"
          key={row.mint}
          onClick={(event: MouseEvent) => open(event, row.mint)}
          sx={{
            cursor: 'pointer',
            position: 'relative',
            backgroundColor: colour.panel,
            borderRadius: `${radius.card}px`,
            p: { xs: 2, md: 2.5 },
            display: 'flex',
            flexWrap: 'wrap',
            gap: '14px 28px',
            alignItems: 'flex-start',
            // The row opens its token: hover tints it and underlines the symbol, a press is stronger and
            // instant, and the ring shows for keyboard focus only (ui-guide interaction, Rules 2, 3 and 7).
            '&:hover': { backgroundColor: colour.panelStrong },
            '&:hover a': { textDecoration: 'underline' },
            '&:active, &:has(a:active)': { backgroundImage: `linear-gradient(${colour.panelStrong}, ${colour.panelStrong})`, transition: 'none' },
            '&:has(a:focus-visible)': { outline: `2px solid ${colour.link}`, outlineOffset: 2 },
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
                // A 44px target of its own for touch, without moving the row's text (negative margin).
                display: 'inline-flex',
                alignItems: 'center',
                alignSelf: 'flex-start',
                minHeight: 44,
                minWidth: 44,
                my: -1.25,
                overflowWrap: 'anywhere',
                // Its focus ring is drawn on the whole card (the row's :has(a:focus-visible)).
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

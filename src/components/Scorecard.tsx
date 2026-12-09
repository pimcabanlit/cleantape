import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import type { ScoredAnswer, ScorecardRow } from '../../shared/scorecard';
import { SCORECARD } from '../../shared/scorecard';
import { said, scorecardLine, scorecardTitle, VERDICT } from '../method/words';
import { colour, radius } from '../theme/tokens';
import { AnswerPill } from './AnswerPill';
import { dayWords } from '../tape/words';

function Answer({ question, a }: { question: string; a: ScoredAnswer }) {
  const s = said(a.got);
  const verdict = a.score ? VERDICT[a.score] : null;
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="label" component="p" sx={{ mb: 0.5 }}>
        {question}
      </Typography>
      <Typography sx={{ mb: 1, fontSize: 15 }}>
        Expected:{' '}
        <Box component="span" sx={{ color: colour.ink }}>
          {a.expected}
        </Box>
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        {s.answer ? (
          <AnswerPill kind="answer" answer={s.answer}>
            {s.words}
          </AnswerPill>
        ) : (
          <AnswerPill kind="none">{s.words}</AnswerPill>
        )}
        <Typography component="span" sx={{ fontSize: 15 }}>
          {s.confidence}
        </Typography>
      </Box>
      {verdict && (
        <Typography sx={{ mt: 1, fontWeight: 600, fontSize: 15, color: a.score === 'right' ? colour.ink : colour.mixed }}>
          <span aria-hidden="true">{verdict.mark} </span>
          {verdict.words}
        </Typography>
      )}
    </Box>
  );
}

function Row({ r }: { r: ScorecardRow }) {
  return (
    <Box component="li" sx={{ listStyle: 'none', backgroundColor: colour.panel, borderRadius: `${radius.card}px`, p: { xs: 2.5, md: 3 } }}>
      <Box sx={{ display: 'grid', gap: { xs: 2, md: 3 }, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1.2fr 1fr 1fr' } }}>
        <Box sx={{ gridColumn: { sm: '1 / -1', md: 'auto' } }}>
          <Typography variant="h3" sx={{ fontSize: 22, fontWeight: 600, color: colour.ink, mb: 0.5 }}>
            {r.token}
          </Typography>
          <Typography sx={{ fontSize: 15, mb: 1 }}>{r.tests}</Typography>
          <Typography variant="label" component="p">
            Recorded {dayWords(r.recorded)} ·{' '}
            <Link component={RouterLink} to={`/token/${r.mint}`}>
              Check it today
            </Link>
          </Typography>
        </Box>
        <Answer question="Is the activity real?" a={r.activity} />
        <Answer question="Could the pools absorb the big holders?" a={r.exit} />
      </Box>
      <Typography sx={{ mt: 2, fontSize: 15, maxWidth: 900 }}>{r.why}</Typography>
    </Box>
  );
}

/** The validation set's results, misses included (look-and-feel.md, Method). */
export function Scorecard({ rows = SCORECARD }: { rows?: ScorecardRow[] }) {
  return (
    <Box component="section" aria-labelledby="scorecard" sx={{ mb: 6 }}>
      <Typography variant="h2" id="scorecard" sx={{ mb: 1.5, scrollMarginTop: 24 }}>
        The scorecard: {scorecardTitle(rows)}
      </Typography>
      <Typography sx={{ maxWidth: 760, mb: 3 }}>{scorecardLine(rows)}</Typography>
      <Box component="ul" aria-label="Each token, what was expected and what CleanTape said" sx={{ display: 'grid', gap: 2, p: 0, m: 0 }}>
        {rows.map((r) => (
          <Row key={r.n} r={r} />
        ))}
      </Box>
    </Box>
  );
}

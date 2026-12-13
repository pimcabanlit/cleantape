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
      <Typography variant="body2" sx={{ mb: 1 }}>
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
        <Typography component="span" variant="body2">
          {s.confidence}
        </Typography>
      </Box>
      {verdict && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          <strong>
            <span aria-hidden="true">{verdict.mark} </span>
            {verdict.words}
          </strong>
        </Typography>
      )}
    </Box>
  );
}

/** One token: its name and what it tests, then each answer, then the reason. Wherever the answers sit
 * beside it, the reason sits under the name in the first column, so it never runs on under them (Dec 13). */
function Row({ r }: { r: ScorecardRow }) {
  return (
    <Box
      component="li"
      sx={{
        listStyle: 'none',
        backgroundColor: colour.panel,
        borderRadius: `${radius.card}px`,
        p: { xs: 2.5, md: 3 },
        display: 'grid',
        columnGap: 3,
        rowGap: 2,
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1.2fr 1fr 1fr' },
        gridTemplateRows: { sm: 'auto auto 1fr', md: 'auto 1fr' },
        gridTemplateAreas: {
          xs: '"head" "act" "exit" "why"',
          sm: '"head act" "why act" "why exit"',
          md: '"head act exit" "why act exit"',
        },
      }}
    >
      <Box sx={{ gridArea: 'head', minWidth: 0 }}>
        <Typography variant="titleStrong" component="h3" sx={{ mb: 0.5 }}>
          {r.token}
        </Typography>
        <Typography variant="body2" sx={{ mb: 1 }}>{r.tests}</Typography>
        <Typography variant="label" component="p">
          Recorded {dayWords(r.recorded)} ·{' '}
          <Link component={RouterLink} to={`/token/${r.mint}`}>
            Check it today
          </Link>
        </Typography>
      </Box>
      <Box sx={{ gridArea: 'act', minWidth: 0 }}>
        <Answer question="Is the activity real?" a={r.activity} />
      </Box>
      <Box sx={{ gridArea: 'exit', minWidth: 0 }}>
        <Answer question="Could the pools absorb the big holders?" a={r.exit} />
      </Box>
      <Typography variant="body2" sx={{ gridArea: 'why', minWidth: 0, m: 0 }}>
        {r.why}
      </Typography>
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
      <Typography sx={{ mb: 3 }}>{scorecardLine(rows)}</Typography>
      <Box component="ul" aria-label="Each token, what was expected and what CleanTape said" sx={{ display: 'grid', gap: 2, p: 0, m: 0 }}>
        {rows.map((r) => (
          <Row key={r.n} r={r} />
        ))}
      </Box>
    </Box>
  );
}

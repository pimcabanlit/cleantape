// The two answer cards of a token check (look-and-feel.md, Components: Answer card): the question, the
// pill and the confidence, one chart with its big figure, the key sentence on a tint of the answer's
// colour, the extra lines, the figures under a dotted rule, what lowered the confidence, and a link to
// the evidence. Every number comes from the stored answer; text from CoinGecko is rendered as text.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import type { ActivityContext, CheckView } from '../../../shared/check';
import type { ActivitySignals } from '../../../server/checks/activity';
import type { ExitSignals } from '../../../server/checks/exit';
import {
  CONFIDENCE_WORDS,
  checkedAt,
  count,
  countedTrades,
  exitFigures,
  LABELS,
  lineSentence,
  pct,
  span,
  times,
  usd,
} from '../../check/words';
import type { CheckState } from '../../check/useCheck';
import { colour, layout, motionMs } from '../../theme/tokens';
import { dottedRule, type Answer } from '../../theme/theme';
import { AnswerPill } from '../AnswerPill';
import { Panel } from '../Panel';
import { StatusNote } from '../StatusNote';
import { NestedCircles, Rings, ringsCaption, UnitsChart } from './Charts';

const QUESTIONS = { activity: 'Who is trading it', exit: 'Could the big holders get out' } as const;
const LOADING = { activity: 'Checking the trades…', exit: 'Reading the holders…' } as const;

/** The key sentence on an 18% tint of the answer's colour (look-and-feel.md, Components). */
function Tinted({ answer, children }: { answer: Answer | null; children: ReactNode }) {
  if (!answer) return <>{children}</>;
  return (
    <Box
      component="span"
      sx={{ backgroundColor: `${colour[answer]}2E`, color: colour.ink, px: 0.5, borderRadius: '4px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}
    >
      {children}
    </Box>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="figureM" component="p" sx={{ m: 0 }}>
        {value}
      </Typography>
      <Typography variant="label" component="p" sx={{ m: 0 }}>
        {label}
      </Typography>
    </Box>
  );
}

function Figures({ items }: { items: { value: string | null; label: string }[] }) {
  const shown = items.filter((i): i is { value: string; label: string } => i.value !== null);
  if (!shown.length) return null;
  return (
    <Box sx={{ borderTop: dottedRule, pt: 2.5, mt: 3, display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
      {shown.map((i) => (
        <Figure key={i.label} {...i} />
      ))}
    </Box>
  );
}

function Lines({ view }: { view: CheckView }) {
  if (!view.lines.length) return null;
  return (
    <Box component="ul" sx={{ paddingInlineStart: 2.5, maxWidth: layout.measure, my: 2, '& li': { mb: 0.75 } }}>
      {view.lines.map((line) => (
        <Typography component="li" variant="body2" key={line.code}>
          {lineSentence(line, view)}
        </Typography>
      ))}
    </Box>
  );
}

/** What lowered the confidence, each gap by its sentence (methodology, Confidence). */
function Gaps({ view }: { view: CheckView }) {
  if (!view.gaps.length) return null;
  return (
    <Box sx={{ borderTop: dottedRule, pt: 2, mt: 3 }}>
      <Typography variant="h3" component="h3" sx={{ fontSize: 16, mb: 1 }}>
        What lowered the confidence
      </Typography>
      <Box component="ul" sx={{ paddingInlineStart: 2.5, maxWidth: layout.measure, m: 0, '& li': { mb: 0.5 } }}>
        {view.gaps.map((gap, i) => (
          <Typography component="li" variant="body2" key={`${gap.code}-${i}`}>
            {gap.note}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}

/** The card's frame: the question, the pills, a stored answer's notice, and a fade-in when it arrives. */
function Card({ view, children, onEvidence, evidenceWords }: { view: CheckView; children: ReactNode; onEvidence: () => void; evidenceWords: string }) {
  const label = view.label ? LABELS[view.label] : undefined;
  return (
    <Panel
      sx={{
        '@keyframes ctFadeIn': { from: { opacity: 0 }, to: { opacity: 1 } },
        animation: `ctFadeIn ${motionMs + 20}ms ease-out`,
        minWidth: 0,
      }}
    >
      <Box component="section" aria-labelledby={`q-${view.answer}`}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 2.5 }}>
          <Typography variant="h2" id={`q-${view.answer}`}>
            {QUESTIONS[view.answer]}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {label ? (
              <AnswerPill kind="answer" answer={label.answer} size="check">
                {label.words}
              </AnswerPill>
            ) : (
              <AnswerPill kind="none" size="check">
                No answer
              </AnswerPill>
            )}
            {view.confidence !== 'high' ? (
              <AnswerPill kind="confidence">{CONFIDENCE_WORDS[view.confidence]}</AnswerPill>
            ) : (
              <Typography variant="label" sx={{ alignSelf: 'center' }}>
                {CONFIDENCE_WORDS.high}
              </Typography>
            )}
          </Box>
        </Box>
        {(view.notice || !view.current) && (
          <StatusNote role="note" sx={{ mb: 2 }}>
            Checked on {checkedAt(view.madeAt)}.{' '}
            {view.notice?.message}
            {!view.current && ` Made under an older version of the method (${view.methodologyVersion}).`}
          </StatusNote>
        )}
        {children}
        <Gaps view={view} />
        {view.evidence.length > 0 && (
          <Link
            href="#evidence"
            onClick={() => onEvidence()}
            sx={{ display: 'inline-flex', alignItems: 'center', mt: 1.5, minHeight: 44 }}
          >
            {evidenceWords}
          </Link>
        )}
      </Box>
    </Panel>
  );
}

export function ActivityCard({ view, onEvidence }: { view: CheckView; onEvidence: () => void }) {
  const s = view.signals as ActivitySignals;
  const c = view.context as ActivityContext;
  const answer = view.label ? LABELS[view.label]!.answer : null;
  const share = s.A5.value;
  const counted = countedTrades(view);
  const turnover = s.A3.value;
  const lastHour = s.A1.value?.h1 != null && s.A2.value?.h1 != null;
  return (
    <Card view={view} onEvidence={onEvidence} evidenceWords="See the 5 wallets and their trades">
      {share !== null && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(150px, 210px) 1fr' }, gap: 3, alignItems: 'center', mb: 2.5 }}>
          <UnitsChart share={share} answer={answer} label={`${pct(share)} of ${count(counted)} trades in the sample came from the busiest 5 wallets.`} />
          <Box>
            <Typography variant="figureXL" component="p" sx={{ m: 0, color: answer ? colour[answer] : colour.ink }} aria-hidden="true">
              {Math.round(share * 100)}
              <Box component="span" sx={{ fontSize: '35%', verticalAlign: 'super' }}>
                %
              </Box>
            </Typography>
            <Typography sx={{ mt: 1, color: colour.ink }}>
              of {count(counted)} trades in the sample came from the busiest 5 wallets
            </Typography>
            {c.sample.spanMinutes !== null && (
              <Typography variant="label" component="p" sx={{ mt: 0.5 }}>
                The sample covers {span(c.sample.spanMinutes)}
                {c.sample.complete ? '' : `, the last ${c.sample.pages} pages of trades`}
              </Typography>
            )}
          </Box>
        </Box>
      )}
      {lastHour && (
        <Typography>
          In the last hour,{' '}
          <Tinted answer={answer}>
            each trader made about {s.A1.value!.h1!.toFixed(1)} trades, of about {usd(s.A2.value!.h1!)} each.
          </Tinted>
        </Typography>
      )}
      <Lines view={view} />
      <Figures
        items={[
          { value: c.uniqueTraders24h === null ? null : count(c.uniqueTraders24h), label: 'different traders in 24 h' },
          { value: s.A1.value?.h24 == null ? null : s.A1.value.h24.toFixed(1), label: 'trades per trader in 24 h' },
          { value: s.A2.value?.h24 == null ? null : usd(s.A2.value.h24), label: 'average trade in 24 h' },
        ]}
      />
      {turnover !== null && turnover >= 1.5 && (
        <Box sx={{ borderTop: dottedRule, pt: 2.5, mt: 3, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(150px, 238px) 1fr' }, gap: 2.5, alignItems: 'center' }}>
          <Rings turnover={turnover} label={`The pool's value traded ${times(turnover)} in 24 hours.`} />
          <Typography variant="body2">
            <Typography variant="figureS" component="span">
              {times(turnover)}
            </Typography>{' '}
            the pool's value traded in 24 h. The filled ring is the pool{ringsCaption(turnover) ? `; ${ringsCaption(turnover)}` : ''}.
          </Typography>
        </Box>
      )}
    </Card>
  );
}

export function ExitCard({ view, onEvidence }: { view: CheckView; onEvidence: () => void }) {
  const s = view.signals as ExitSignals;
  const f = exitFigures(view);
  const answer = view.label ? LABELS[view.label]!.answer : null;
  const chart = f.ratio !== null && f.buyers !== null && f.depth !== null && f.depth > 0;
  return (
    <Card view={view} onEvidence={onEvidence} evidenceWords="See the holders and the pools">
      {chart && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(170px, 260px) 1fr' }, gap: 3, alignItems: 'end', mb: 2.5 }}>
          <NestedCircles
            holders={f.buyers!}
            depth={f.depth!}
            answer={answer}
            label={`Market buyers among the top holders own ${usd(f.buyers!)}; the token's pools could absorb about ${usd(f.depth!)}.`}
          />
          <Box>
            <Typography variant="figureXL" component="p" sx={{ m: 0, color: answer ? colour[answer] : colour.ink }} aria-hidden="true">
              {times(f.ratio!).replace('×', '')}
              <Box component="span" sx={{ fontSize: '35%', verticalAlign: 'super' }}>
                ×
              </Box>
            </Typography>
            <Typography sx={{ mt: 1, color: colour.ink }}>what the market buyers hold against what the pools could absorb</Typography>
          </Box>
        </Box>
      )}
      {chart && (
        <Typography>
          {f.buyersCount === 1 ? 'The one top holder' : `The ${count(f.buyersCount)} top holders`} who bought on the market{' '}
          <Tinted answer={answer}>
            {f.buyersCount === 1 ? 'owns' : 'own'} {usd(f.buyers!)}.
          </Tinted> The token's pools could absorb about {usd(f.depth!)}.
        </Typography>
      )}
      <Lines view={view} />
      <Figures
        items={[
          { value: s.E5.value === null ? null : times(s.E5.value), label: 'the 10 largest market buyers, against the pools' },
          {
            value: s.E6.value === null ? null : times(s.E6.value.ratio),
            label: `the largest market buyer${s.E6.value?.supply != null ? `, ${pct(s.E6.value.supply)} of supply` : ''}`,
          },
          { value: f.counted === null ? null : count(f.counted), label: 'of the top 40 holders counted' },
        ]}
      />
    </Card>
  );
}

/** A card's space while its answer is on the way, or when it couldn't be had. */
export function PendingCard({ answer, state }: { answer: 'activity' | 'exit'; state: Exclude<CheckState, { status: 'ok' }> }) {
  return (
    <Panel dashed sx={{ minHeight: { md: 420 } }}>
      <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
        {QUESTIONS[answer]}
      </Typography>
      {state.status === 'loading' ? (
        <Typography role="status">{LOADING[answer]}</Typography>
      ) : (
        <Typography role="alert">{state.problem.message}</Typography>
      )}
    </Panel>
  );
}

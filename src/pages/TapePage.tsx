// Today's tape (`/`, `/tape/:date`, look-and-feel.md, Today's tape): the finding as the title, the search,
// the bubbles beside the title, then the day's tokens ranked by how concentrated their trading is, and the
// past tapes. Everything comes from the stored tape (`/api/tape/...`): a visit makes no CoinGecko call.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { Link as RouterLink, useParams } from 'react-router';
import type { ForwardFile } from '../../shared/forward-files';
import type { TapeView } from '../../shared/tape';
import { usd } from '../check/words';
import { CheckForm } from '../components/CheckForm';
import { Panel } from '../components/Panel';
import { Bubbles } from '../components/tape/Bubbles';
import { TapeRows } from '../components/tape/TapeRows';
import { useTape } from '../tape/useTape';
import { dayWords, findingText, utcTime, tapeFinding, thinNote, totalVolume } from '../tape/words';
import { ShareBar } from '../components/ShareBar';
import { FORWARD } from '../components/ForwardTest';
import { forwardLine } from '../method/forward';
import { tapeSharePath } from '../../shared/share';
import { colour } from '../theme/tokens';
import { page } from '../theme/theme';
import { usePageTitle } from '../usePageTitle';

const todayUtc = () => new Date().toISOString().slice(0, 10);

function MethodLine() {
  return (
    <Typography variant="body2">
      Labels are CleanTape's own reading of public data, not CoinGecko's, and not financial advice.{' '}
      <Link component={RouterLink} to="/method">
        How they are computed
      </Link>
      .
    </Typography>
  );
}

/** The forward test's result in one line, once a day is graded (docs/forward-test.md). */
export function ForwardLine({ result = FORWARD }: { result?: ForwardFile }) {
  const line = forwardLine(result);
  if (!line) return null;
  return (
    <Typography variant="body2" sx={{ mt: 1 }}>
      {line}{' '}
      <Link component={RouterLink} to="/method#forward-test">
        The full result
      </Link>
      .
    </Typography>
  );
}

/** The page's top: its line, the title, the paragraph and the search, with the bubbles beside them. */
function Top({ kicker, title, intro, chart }: { kicker: string; title: ReactNode; intro: ReactNode; chart?: ReactNode }) {
  return (
    <Box component="section" sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 4, md: '32px 56px' }, alignItems: 'center', mb: { xs: 5, md: 6 } }}>
      <Box sx={{ flex: '1 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="label" component="p">
          {kicker}
        </Typography>
        <Typography variant="h1" sx={{ overflowWrap: 'anywhere' }}>
          {title}
        </Typography>
        <Typography component="div" sx={{ maxWidth: 640 }}>
          {intro}
        </Typography>
        <Box sx={{ maxWidth: 744 }}>
          <CheckForm label="Check any Solana token by its mint address" />
        </Box>
      </Box>
      {chart && <Box sx={{ flex: '0 1 380px', minWidth: 0, display: 'flex', justifyContent: 'center', mx: 'auto' }}>{chart}</Box>}
    </Box>
  );
}

function PastTapes({ tape }: { tape: TapeView }) {
  const past = tape.days.filter((d) => d !== tape.day);
  if (past.length === 0) return null;
  return (
    <Typography variant="body2" component="nav" aria-label="Past tapes" sx={{ mt: 1 }}>
      Past tapes:{' '}
      {past.map((d, i) => (
        <span key={d}>
          {i > 0 && ' · '}
          <Link component={RouterLink} to={`/tape/${d}`}>
            {dayWords(d).replace(/, \d{4}$/, '')}
          </Link>
        </span>
      ))}
    </Typography>
  );
}

function Tape({ tape, asked }: { tape: TapeView; asked: string | undefined }) {
  const today = tape.day === todayUtc();
  const name = today && !asked ? "Today's tape" : `The tape for ${dayWords(tape.day)}`;
  const made = tape.finishedAt ?? tape.startedAt;
  const finding = tapeFinding(tape);
  const volume = totalVolume(tape);
  const unchecked = tape.entries - tape.rows.filter((r) => r.state !== 'pending').length;

  if (tape.state === 'failed') {
    return (
      <Top
        kicker={today && !asked ? `${name} · ${dayWords(tape.day)}` : name}
        title="There is no tape for this day"
        intro={<p>CoinGecko's trending pools couldn't be read that morning, so no token was checked.</p>}
      />
    );
  }

  return (
    <>
      <Top
        kicker={`${name} · ${today && !asked ? `${dayWords(tape.day)} · ` : ''}checked at ${utcTime(made)}`}
        title={
          <>
            {finding.lead}
            <Box component="span" sx={{ color: finding.answer ? colour[finding.answer] : 'inherit' }}>
              {finding.key}
            </Box>
            {finding.exit && (
              <>
                {finding.exit.before}
                <Box component="span" sx={{ color: finding.exit.answer ? colour[finding.exit.answer] : 'inherit' }}>
                  {finding.exit.key}
                </Box>
              </>
            )}
          </>
        }
        intro={
          <>
            <p style={{ margin: 0 }}>
              The day's trending Solana tokens, checked for who is trading them and whether their pools could absorb the
              big holders leaving. A thin exit means the holders who bought on the market hold more than twice
              what its pools could absorb, or its liquidity was pulled.
              {volume !== null ? ` ${usd(volume)} traded in their trending pools in 24 hours.` : ''}
            </p>
            {thinNote(tape) && <Box component="p" sx={{ m: 0, mt: 1.5 }}>{thinNote(tape)}</Box>}
            {unchecked > 0 && (
              <Box component="p" sx={{ m: 0, mt: 1.5 }}>
                {tape.state === 'running'
                  ? `${tape.checked} of ${tape.entries} tokens checked so far; the rest are checked within the hour.`
                  : `${tape.entries - unchecked} of ${tape.entries} tokens were checked; the rest weren't reached in time.`}
              </Box>
            )}
          </>
        }
        chart={<Bubbles rows={tape.rows} />}
      />
      {tape.state !== 'running' && (
        <Box sx={{ mb: 4 }}>
          <ShareBar path={tapeSharePath(tape.day)} finding={findingText(finding)} label="Share this tape" />
        </Box>
      )}
      <Box component="section" aria-labelledby="tape-list" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="h2" id="tape-list">
            Ranked by how concentrated the trading is
          </Typography>
          <Typography variant="label">few wallets first</Typography>
        </Box>
        <TapeRows rows={tape.rows} />
      </Box>
      <MethodLine />
      <ForwardLine />
      <PastTapes tape={tape} />
    </>
  );
}

export function TapePage() {
  const { date } = useParams();
  const state = useTape(date);
  usePageTitle(date ? `The tape for ${date}` : "Today's tape");

  let body: ReactNode;
  if (state.status === 'ok') {
    body = <Tape tape={state.tape} asked={date} />;
  } else if (state.status === 'loading') {
    body = (
      <Top
        kicker={date ? 'A past tape' : "Today's tape"}
        title={date ? `The tape for ${date}` : "Today's trending Solana tokens"}
        intro={
          <Panel dashed sx={{ mt: 1 }}>
            <Typography>Reading the tape…</Typography>
          </Panel>
        }
      />
    );
  } else if (state.httpStatus === 404 && state.problem.error === 'no_tape' && !date) {
    body = (
      <Top
        kicker="Today's tape"
        title="Is the trading on today's trending Solana tokens real?"
        intro={
          <>
            <p style={{ margin: 0 }}>
              Once a day, CleanTape checks the trending Solana tokens for who is trading them and whether their pools
              could absorb the big holders leaving, and ranks them here with the evidence behind each answer.
            </p>
            <Panel dashed sx={{ mt: 2 }}>
              <Typography>
                The first tape appears after the daily check runs. Until then, read{' '}
                <Link component={RouterLink} to="/method">
                  how each answer is computed
                </Link>
                .
              </Typography>
            </Panel>
          </>
        }
      />
    );
  } else {
    body = (
      <Top
        kicker={date ? 'A past tape' : "Today's tape"}
        title={state.problem.error === 'no_tape' ? 'There is no tape for that day' : state.problem.error === 'bad_date' ? "That isn't a tape date" : "Couldn't read the tape"}
        intro={
          <p style={{ margin: 0 }}>
            {state.problem.message}{' '}
            {date && (
              <Link component={RouterLink} to="/">
                Open today's tape
              </Link>
            )}
          </p>
        }
      />
    );
  }

  return (
    <Box sx={{ ...page, pt: { xs: 4, md: 7 } }}>
      {body}
      {state.status !== 'ok' && <MethodLine />}
    </Box>
  );
}

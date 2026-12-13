// A token check (`/token/:mint`, look-and-feel.md, A token check): the finding as the title, the two
// answers side by side as each arrives, the fact tiles, and the evidence with how it is computed.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router';
import type { ActivityContext, CheckView } from '../../shared/check';
import { isAddress, shortAddress } from '../../shared/validate';
import { activityFinding, checkedAt, checkFindingText, count, exitFinding, poolUrl, tokenTitle, type Phrase } from '../check/words';
import { ShareBar } from '../components/ShareBar';
import { tokenSharePath } from '../../shared/share';
import { canRetry, useCheck, type CheckState } from '../check/useCheck';
import { CheckForm } from '../components/CheckForm';
import { ActivityCard, ExitCard, PendingCard } from '../components/check/AnswerCards';
import { EvidenceDrawer } from '../components/check/Evidence';
import { FactTiles } from '../components/check/FactTiles';
import { colour } from '../theme/tokens';
import { page } from '../theme/theme';
import { usePageTitle } from '../usePageTitle';

type Pending = Exclude<CheckState, { status: 'ok' }>;

function Key({ phrase }: { phrase: Phrase }) {
  return (
    <>
      {phrase.before}
      <Box component="span" sx={{ color: phrase.answer ? colour[phrase.answer] : 'inherit' }}>
        {phrase.key}
      </Box>
      {phrase.after}
    </>
  );
}

/** The finding as the title (look-and-feel.md, Rules 4), from whichever answers have arrived. */
function Finding({ title, activity, exit, waiting }: { title: string; activity?: CheckView; exit?: CheckView; waiting: boolean }) {
  const a = activity ? activityFinding(activity) : null;
  const e = exit ? exitFinding(exit) : null;
  return (
    <Typography variant="h1" sx={{ maxWidth: 900, mb: 2, overflowWrap: 'anywhere' }}>
      {title}:{' '}
      {a && <Key phrase={a} />}
      {a && e && ', and '}
      {e && <Key phrase={e} />}
      {!a && !e && (waiting ? 'checking who is trading it and whether its holders could get out' : "couldn't be checked just now")}
    </Typography>
  );
}

/** The page's actions (ui-guide usability, Rules 3, 4 and 12): reading the finding is the main task, so
 * "Check another token" is outlined; when an answer failed in a way a second try can clear, "Check again"
 * is the one filled button. */
function Actions({ onRetry }: { onRetry?: () => void }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
      {onRetry && (
        <Button variant="contained" color="primary" onClick={onRetry}>
          Check again
        </Button>
      )}
      <Button component={RouterLink} to="/token" variant="outlined">
        Check another token
      </Button>
    </Box>
  );
}

export function TokenPage() {
  const { mint } = useParams();
  const valid = mint !== undefined && isAddress(mint);
  const [attempts, setAttempts] = useState({ activity: 0, exit: 0 });
  const activity = useCheck(valid ? mint! : null, 'activity', attempts.activity);
  const exit = useCheck(valid ? mint! : null, 'exit', attempts.exit);
  // Asks again only for the answers that failed; an answer already shown stays.
  const retry =
    canRetry(activity) || canRetry(exit)
      ? () => setAttempts((n) => ({ activity: n.activity + (canRetry(activity) ? 1 : 0), exit: n.exit + (canRetry(exit) ? 1 : 0) }))
      : undefined;
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const a = activity.status === 'ok' ? activity.view : undefined;
  const e = exit.status === 'ok' ? exit.view : undefined;
  const title = valid ? tokenTitle([a, e], mint!) : '';
  usePageTitle(valid ? `${title}: token check` : 'Token check');

  if (!mint) {
    return (
      <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
        <Typography variant="h1" sx={{ mb: 3 }}>
          Check a token
        </Typography>
        <Box sx={{ maxWidth: 744 }}>
          <CheckForm />
        </Box>
      </Box>
    );
  }

  const notFound = [activity, exit].some((s) => s.status === 'problem' && s.httpStatus === 404 && s.problem.error === 'not_found');
  if (!valid || notFound) {
    return (
      <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
        <Typography variant="label" component="p" sx={{ mb: 1.5 }}>
          Token check
        </Typography>
        <Typography variant="h1" sx={{ mb: 2 }}>
          {valid ? 'CoinGecko has no Solana token at this address' : "That isn't a Solana mint address"}
        </Typography>
        <Typography sx={{ mb: 3 }}>
          {valid
            ? 'Check the address: a look-alike token can share a name but never a mint.'
            : 'A mint address is 32 to 44 letters and digits. Paste it again to check.'}
        </Typography>
        {valid && (
          <Typography variant="mono" component="p" sx={{ wordBreak: 'break-all', mb: 3 }}>
            {mint}
          </Typography>
        )}
        <Box sx={{ maxWidth: 744 }}>
          <CheckForm />
        </Box>
      </Box>
    );
  }

  const made = [a, e].filter((v): v is CheckView => !!v).map((v) => v.madeAt).sort()[0];
  const pool = a?.pool ?? e?.pool ?? null;
  const age = (a?.context as ActivityContext | undefined)?.age;
  const views = [a, e].filter((v): v is CheckView => !!v);

  return (
    <Box sx={{ ...page, pt: { xs: 4, md: 7 } }}>
      <Typography variant="label" component="p" sx={{ mb: 1.5 }}>
        Token check{made ? ` · checked ${checkedAt(made)}` : ''}
      </Typography>
      <Finding title={title} activity={a} exit={e} waiting={activity.status === 'loading' || exit.status === 'loading'} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-end', mb: 4 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="p" variant="mono" sx={{ color: colour.ink, wordBreak: 'break-all', mb: 0.75 }}>
            {mint}
          </Typography>
          {pool && (
            <Typography variant="body2" component="p">
              {a?.token.name && a.token.name !== title ? `${a.token.name} · ` : ''}
              {a?.pool ? 'Main pool' : 'Pool'}{' '}
              {poolUrl(pool) ? (
                <Link href={poolUrl(pool)!} rel="noopener noreferrer" target="_blank" sx={{ typography: 'mono', color: colour.link }}>
                  {shortAddress(pool)}
                </Link>
              ) : (
                <Typography variant="mono">{shortAddress(pool)}</Typography>
              )}
              {age?.days != null ? ` · at least ${count(Math.floor(age.days))} days old` : ''}
            </Typography>
          )}
        </Box>
        <Actions onRetry={retry} />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, alignItems: 'start', mb: 2 }}>
        {a ? <ActivityCard view={a} onEvidence={() => setEvidenceOpen(true)} /> : <PendingCard answer="activity" state={activity as Pending} />}
        {e ? <ExitCard view={e} onEvidence={() => setEvidenceOpen(true)} /> : <PendingCard answer="exit" state={exit as Pending} />}
      </Box>

      {a && e && (
        <Box sx={{ mb: 3 }}>
          <ShareBar path={tokenSharePath(mint)} finding={checkFindingText(a, e, mint)} label="Share this check" />
        </Box>
      )}

      <Box sx={{ mb: 2 }}>
        <FactTiles activity={a} exit={e} />
      </Box>

      {views.length > 0 && <EvidenceDrawer views={views} open={evidenceOpen} onToggle={setEvidenceOpen} />}

      <Typography variant="body2" sx={{ mt: 3 }}>
        Labels, findings and confidence are CleanTape's own, computed from CoinGecko data by{' '}
        <Link component={RouterLink} to="/method">
          the published method
        </Link>
        . They describe the trading and the holders, not the people behind them.
      </Typography>
    </Box>
  );
}

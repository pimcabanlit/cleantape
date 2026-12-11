import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import type { ForwardFile } from '../../shared/forward-files';
import stored from '../../forward-test/result.json';
import {
  forwardActivity,
  forwardDays,
  forwardIntro,
  forwardLeftOut,
  forwardNumbers,
  forwardPlain,
  forwardSecondary,
  forwardTitle,
  isInterim,
} from '../method/forward';
import { colour } from '../theme/tokens';
import { Panel } from './Panel';

const REPO = 'https://github.com/pimcabanlit/cleantape/blob/main';

/** The result as committed in forward-test/result.json, written by scripts/forward-result.ts. */
export const FORWARD = stored as unknown as ForwardFile;

/** The forward test's result on the Method page (docs/forward-test.md), whatever it shows. */
export function ForwardTest({ result = FORWARD }: { result?: ForwardFile }) {
  const plain = forwardPlain(result);
  const lines = [forwardNumbers(result), forwardSecondary(result), forwardActivity(result), forwardLeftOut(result)].filter(Boolean) as string[];
  return (
    <Box component="section" aria-labelledby="forward-test" sx={{ mb: 6 }}>
      <Typography variant="h2" id="forward-test" sx={{ mb: 1.5, scrollMarginTop: 24 }}>
        {forwardTitle(result)}
      </Typography>
      <Typography sx={{ maxWidth: 760, mb: 3 }}>{forwardIntro()}</Typography>
      <Panel dashed={!plain}>
        {plain && (
          <Typography sx={{ color: colour.ink, fontSize: 20, fontWeight: 600, mb: 2, maxWidth: 820 }}>{plain}</Typography>
        )}
        {isInterim(result) && (
          <Typography sx={{ fontWeight: 600, mb: 1.5 }}>This is an interim result: not every counted day has been graded yet.</Typography>
        )}
        <Typography sx={{ mb: lines.length ? 1.5 : 0 }}>{forwardDays(result)}</Typography>
        {lines.map((l, i) => (
          <Typography key={l} sx={{ mb: i < lines.length - 1 ? 1.5 : 0, fontSize: 15 }}>
            {l}
          </Typography>
        ))}
      </Panel>
      <Typography sx={{ maxWidth: 760, mt: 2 }}>
        The rules, written before the first grade: <Link href={`${REPO}/docs/forward-test.md`}>the forward test</Link>. The locked tapes and
        their Bitcoin proofs: <Link href={`${REPO.replace('/blob/', '/tree/')}/forward-test`}>forward-test/</Link>. The grading code:{' '}
        <Link href={`${REPO}/shared/forward-test.ts`}>shared/forward-test.ts</Link>.
      </Typography>
    </Box>
  );
}

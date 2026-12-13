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
      <Typography sx={{ mb: 3 }}>{forwardIntro()}</Typography>
      {/* Two columns from md up (Dec 13): the result and where it stands on the left, the numbers behind it
          on the right, so short running lines don't leave half the panel empty. */}
      <Panel dashed={!plain}>
        <Box
          sx={{
            display: 'grid',
            gap: { xs: 2.5, md: 4 },
            gridTemplateColumns: { xs: '1fr', md: lines.length ? '1fr 1fr' : '1fr' },
            alignItems: 'start',
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {plain && (
              <Typography variant="titleStrong" sx={{ m: 0 }}>
                {plain}
              </Typography>
            )}
            {isInterim(result) && (
              <Typography variant="body2" sx={{ m: 0 }}>
                <strong>This is an interim result: not every counted day has been graded yet.</strong>
              </Typography>
            )}
            <Typography variant="body2" sx={{ m: 0 }}>
              {forwardDays(result)}
            </Typography>
          </Box>
          {lines.length > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography variant="subtitle" component="h3" sx={{ m: 0 }}>
                The numbers behind it
              </Typography>
              {lines.map((l) => (
                <Typography key={l} variant="body2" sx={{ m: 0 }}>
                  {l}
                </Typography>
              ))}
            </Box>
          )}
        </Box>
      </Panel>
      <Typography sx={{ mt: 2 }}>
        The rules, written before the first grade: <Link href={`${REPO}/docs/forward-test.md`}>the forward test</Link>. The locked tapes and
        their Bitcoin proofs: <Link href={`${REPO.replace('/blob/', '/tree/')}/forward-test`}>forward-test/</Link>. The grading code:{' '}
        <Link href={`${REPO}/shared/forward-test.ts`}>shared/forward-test.ts</Link>.
      </Typography>
    </Box>
  );
}

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { CheckForm } from '../components/CheckForm';
import { Notice } from '../components/Notice';
import { Panel } from '../components/Panel';
import { usePageTitle } from '../usePageTitle';
import { page } from '../theme/theme';

/** Today's tape (`/`, `/tape/:date`). Placeholder until Phase 4, task 2 builds the daily check. */
export function TapePage() {
  usePageTitle("Today's tape");
  return (
    <>
      <Notice>Placeholder: Today's tape is built in Phase 4. Nothing on this page is a result yet.</Notice>
      <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
        <Typography variant="label" component="p" sx={{ mb: 1.5 }}>
          Today's tape
        </Typography>
        <Typography variant="h1" sx={{ maxWidth: 760, mb: 2 }}>
          Is the trading on today's trending Solana tokens real?
        </Typography>
        <Typography sx={{ maxWidth: 640, mb: 4 }}>
          Once a day, CleanTape checks the trending Solana tokens for who is trading them and whether their pools
          could absorb the big holders leaving, and ranks them here with the evidence behind each answer.
        </Typography>
        <Box sx={{ maxWidth: 744, mb: 8 }}>
          <CheckForm label="Check any Solana token by its mint address" />
        </Box>
        <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
          Ranked by how concentrated the trading is
        </Typography>
        <Panel dashed>
          <Typography>
            The first tape appears after the daily check runs. Until then, read{' '}
            <Link component={RouterLink} to="/method">
              how each answer is computed
            </Link>
            .
          </Typography>
        </Panel>
      </Box>
    </>
  );
}

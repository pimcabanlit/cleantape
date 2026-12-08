import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { usePageTitle } from '../usePageTitle';
import { page } from '../theme/theme';

export function NotFoundPage() {
  usePageTitle('Not found');
  return (
    <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
      <Typography variant="h1" sx={{ mb: 2 }}>
        There's no page here
      </Typography>
      <Typography>
        Go to{' '}
        <Link component={RouterLink} to="/">
          Today's tape
        </Link>{' '}
        or{' '}
        <Link component={RouterLink} to="/token">
          check a token
        </Link>
        .
      </Typography>
    </Box>
  );
}

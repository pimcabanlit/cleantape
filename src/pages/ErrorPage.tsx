// What a visitor sees when a page fails to render (instead of React Router's developer page). The usual
// cause is a deploy: a tab opened before it asks for files the new deploy no longer serves, so the fix is
// a reload. The error itself is not shown: it can carry a file path or a stack, and says nothing useful
// to a visitor.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { page } from '../theme/theme';
import { usePageTitle } from '../usePageTitle';

export function ErrorPage() {
  usePageTitle("This page couldn't load");
  return (
    <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
      <Typography variant="h1" sx={{ mb: 2 }}>
        This page couldn't load
      </Typography>
      <Typography sx={{ mb: 3 }}>
        CleanTape may have just been updated. Reload to get the new version, or go to{' '}
        <Link component={RouterLink} to="/">
          Today's tape
        </Link>
        .
      </Typography>
      <Button variant="contained" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </Box>
  );
}

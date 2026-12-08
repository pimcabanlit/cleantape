import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { Mark } from './Mark';
import { dottedRule, page } from '../theme/theme';

/** On every page: the disclaimer, the privacy note's link and the attribution (look-and-feel.md, Rules 11). */
export function Footer() {
  return (
    <Box component="footer" sx={{ ...page, mt: 9, pb: 6 }}>
      <Box
        sx={{
          borderTop: dottedRule,
          pt: 3,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 2,
          justifyContent: 'space-between',
          alignItems: 'baseline',
        }}
      >
        <Typography variant="body2" component="p" sx={{ m: 0 }}>
          <Mark size={16} /> · Labels are CleanTape's own, computed from public data. Not financial advice.{' '}
          <Link component={RouterLink} to="/method#privacy">
            What we keep
          </Link>
        </Typography>
        <Typography variant="body2" component="p" sx={{ m: 0 }}>
          Data by{' '}
          <Link href="https://www.coingecko.com/en/api" rel="noopener noreferrer">
            CoinGecko API
          </Link>
        </Typography>
      </Box>
    </Box>
  );
}

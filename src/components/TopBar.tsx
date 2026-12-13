import Box from '@mui/material/Box';
import { NavLink, Link as RouterLink } from 'react-router';
import { Mark } from './Mark';
import { dottedRule, page } from '../theme/theme';
import { colour, motionMs, radius } from '../theme/tokens';

const nav = [
  { to: '/', label: "Today's tape", end: true },
  { to: '/token', label: 'Check a token', end: false },
  { to: '/wallet', label: 'Check a wallet', end: false },
  { to: '/method', label: 'Method', end: false },
];

export function TopBar() {
  return (
    <Box component="header" sx={page}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          py: { xs: 2, md: 3 },
          borderBottom: dottedRule,
        }}
      >
        <Box component={RouterLink} to="/" aria-label="CleanTape, Today's tape" sx={{ textDecoration: 'none', minHeight: 44, display: 'flex', alignItems: 'center' }}>
          <Mark />
        </Box>
        <Box component="nav" aria-label="Main">
          <Box component="ul" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, listStyle: 'none', m: 0, p: 0 }}>
            {nav.map((item) => (
              <li key={item.to}>
                <Box
                  component={NavLink}
                  to={item.to}
                  end={item.end}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minHeight: 44,
                    px: 2,
                    borderRadius: `${radius.pill}px`,
                    color: colour.soft,
                    textDecoration: 'none',
                    typography: 'control',
                    transition: `background-color ${motionMs}ms, color ${motionMs}ms`,
                    '&:hover': { color: colour.ink, backgroundColor: colour.panel },
                    // The current page: a stronger fill and a heavier weight, so it differs from hover by more
                    // than its tint (ui-guide interaction, Rules 2 and 9).
                    '&[aria-current="page"]': { color: colour.ink, backgroundColor: colour.panelStrong, fontWeight: 600 },
                  }}
                >
                  {item.label}
                </Box>
              </li>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

import Box from '@mui/material/Box';
import type { SxProps, Theme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { colour, layout, radius } from '../theme/tokens';

function InfoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flex: 'none', marginTop: 2 }}>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M12 11v6M12 7.4v.4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * What the service says about itself: a cap, a pause, a time limit, an answer stored earlier
 * (look-and-feel.md, Components: Status note). White on `--panel-strong` with an info circle, never in an
 * answer colour, so amber keeps meaning "mixed" and medium or low confidence.
 */
export function StatusNote({
  children,
  action,
  role = 'status',
  sx,
}: {
  children: ReactNode;
  action?: ReactNode;
  role?: 'status' | 'note';
  sx?: SxProps<Theme>;
}) {
  return (
    <Box
      role={role}
      sx={[
        {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1.5,
          p: 1.5,
          borderRadius: `${radius.control}px`,
          backgroundColor: colour.panelStrong,
          color: colour.ink,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flex: '1 1 280px', minWidth: 0, typography: 'body2', color: 'inherit' }}>
        <InfoIcon />
        <Box component="span" sx={{ maxWidth: layout.measure }}>{children}</Box>
      </Box>
      {action}
    </Box>
  );
}

import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { colour } from '../theme/tokens';

/**
 * The yellow notice for sample and placeholder states (look-and-feel.md, `--key`, Rules 1):
 * anything on screen that isn't a real result says so here.
 */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <Box
      role="note"
      sx={{ backgroundColor: colour.key, color: colour.night, fontSize: 15, lineHeight: 1.4, px: 'max(3vw, 16px)', py: 1.25 }}
    >
      {children}
    </Box>
  );
}

import Box from '@mui/material/Box';
import type { SxProps, Theme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { colour, radius } from '../theme/tokens';

/** A card on the field: `--panel`, no border, no shadow; dashed when it holds space for no data. */
export function Panel({ children, dashed = false, sx }: { children: ReactNode; dashed?: boolean; sx?: SxProps<Theme> }) {
  return (
    <Box
      sx={[
        { backgroundColor: colour.panel, borderRadius: `${radius.card}px`, p: { xs: 2.5, md: 3.5 } },
        dashed && { backgroundColor: 'transparent', border: `2px dashed ${colour.guide}` },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}

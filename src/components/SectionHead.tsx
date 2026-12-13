import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { Panel } from './Panel';

export type Figure = { value: string; label: string };

/** A section's title and opening paragraph, with its key figures beside them from 900px (Dec 13): the
 * paragraph keeps the measure, and the figures fill the rest of the row instead of leaving it empty. */
export function SectionHead({ id, title, intro, figures }: { id: string; title: ReactNode; intro: ReactNode; figures: Figure[] }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 2.5, md: 4 },
        gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
        alignItems: 'end',
        mb: 3,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h2" id={id} sx={{ mb: 1.5, scrollMarginTop: 24 }}>
          {title}
        </Typography>
        <Typography sx={{ m: 0 }}>{intro}</Typography>
      </Box>
      <Box
        component="ul"
        aria-label="In figures"
        sx={{ display: 'grid', gap: 2, gridTemplateColumns: `repeat(${figures.length}, minmax(0, 1fr))`, p: 0, m: 0 }}
      >
        {figures.map((f) => (
          <Box component="li" key={f.label} sx={{ listStyle: 'none', minWidth: 0 }}>
            <Panel sx={{ p: { xs: 2, md: 2.5 }, height: '100%' }}>
              <Typography variant="figureL" component="p" sx={{ m: 0, lineHeight: 1 }}>
                {f.value}
              </Typography>
              <Typography variant="label" component="p" sx={{ mt: 1, mb: 0 }}>
                {f.label}
              </Typography>
            </Panel>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

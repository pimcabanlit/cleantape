// Today's tape as circles (look-and-feel.md, Charts: Bubbles): area is the trending pool's 24-hour
// volume, colour is the activity answer, and a dashed ring has no answer. The text alternative lists
// every circle, and the rows below say the same in words.
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { TapeRow } from '../../../shared/tape';
import { LABELS, usd } from '../../check/words';
import { bounds, pack } from '../../tape/pack';
import { rowTitle } from '../../tape/words';
import { colour, font } from '../../theme/tokens';

/** Circles drawn: the largest volumes, enough to read at 375px. */
const MAX_BUBBLES = 20;
/** The chart's own units: the largest circle's radius, and the smallest drawn. */
const R_MAX = 120;
const R_MIN = 6;
/** A circle this large (in chart units) holds its symbol and volume. */
const R_LABEL = 34;

function activityWords(row: TapeRow): string {
  const label = row.activity?.label ? LABELS[row.activity.label] : undefined;
  return label ? label.words.toLowerCase() : 'no activity answer';
}

export function Bubbles({ rows }: { rows: TapeRow[] }) {
  const drawn = rows
    .filter((r) => r.volume24hUsd !== null && r.volume24hUsd > 0)
    .sort((a, b) => b.volume24hUsd! - a.volume24hUsd!)
    .slice(0, MAX_BUBBLES);
  if (drawn.length === 0) return null;

  // Area-true: radius grows with the square root of volume.
  const top = Math.sqrt(drawn[0]!.volume24hUsd!);
  const radii = drawn.map((r) => Math.max(R_MIN, (Math.sqrt(r.volume24hUsd!) / top) * R_MAX));
  const placed = pack(radii, 4);
  const [x0, y0, w, h] = bounds(placed);
  const pad = 4;
  const left = drawn.length < rows.length ? rows.length - drawn.length : 0;
  const description = `Circles sized by 24-hour volume: ${drawn
    .map((r) => `${rowTitle(r)} ${usd(r.volume24hUsd!)}, ${activityWords(r)}`)
    .join('; ')}.`;

  return (
    <Box component="figure" sx={{ m: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.25, width: '100%' }}>
      <Box
        component="svg"
        role="img"
        aria-label={description}
        viewBox={`${x0 - pad} ${y0 - pad} ${w + 2 * pad} ${h + 2 * pad}`}
        sx={{ width: '100%', maxWidth: 380, height: 'auto', display: 'block', overflow: 'visible' }}
      >
        {drawn.map((row, i) => {
          const p = placed[i]!;
          const label = row.activity?.label ? LABELS[row.activity.label] : undefined;
          const fill = label ? colour[label.answer] : 'rgba(255,255,255,.04)';
          const ink = label ? colour.night : colour.ink;
          const big = p.r >= R_LABEL;
          return (
            <g key={row.mint} aria-hidden="true">
              <circle
                cx={p.x}
                cy={p.y}
                r={label ? p.r : p.r - 1}
                fill={fill}
                stroke={label ? 'none' : colour.soft}
                strokeWidth={label ? 0 : 2}
                strokeDasharray={label ? undefined : '6 5'}
              />
              {big && (
                <>
                  <text x={p.x} y={p.y - p.r * 0.12} textAnchor="middle" fill={ink} style={{ font: `600 ${Math.min(16, p.r / 3)}px ${font.sans}` }}>
                    {rowTitle(row).slice(0, 10)}
                  </text>
                  <text x={p.x} y={p.y + p.r * 0.32} textAnchor="middle" fill={ink} style={{ font: `400 ${Math.min(28, p.r / 2.4)}px ${font.figure}` }}>
                    {usd(row.volume24hUsd!)}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </Box>
      <Typography component="figcaption" variant="body2" sx={{ fontSize: 13, color: colour.faint, textAlign: 'center', maxWidth: 380 }}>
        Circle area is the trending pool's 24-hour volume. Colour is who is trading it; a dashed ring has no answer.
        {left > 0 ? ` ${left} with no 24-hour volume ${left === 1 ? 'is' : 'are'} not drawn.` : ''}
      </Typography>
    </Box>
  );
}

// The token check's charts (look-and-feel.md, Charts): units for the trade sample, area-true nested
// circles for the exit, rings for turnover. Each is an SVG with role="img" and a text alternative, its
// labels on the marks, and readable without colour.
import { chartType, colour, font } from '../../theme/tokens';
import type { Answer } from '../../theme/theme';
import { count, usd } from '../../check/words';

// Unfilled marks are `--guide` (look-and-feel.md, Colour).
const REST = colour.guide;
const fill = (answer: Answer | null) => (answer ? colour[answer] : REST);

/** 100 dots for the trade sample; the share made by the busiest 5 wallets in the answer's colour. */
export function UnitsChart({ share, answer, label }: { share: number; answer: Answer | null; label: string }) {
  const filled = Math.round(Math.min(Math.max(share, 0), 1) * 100);
  const dots = Array.from({ length: 100 }, (_, i) => (
    <circle key={i} cx={10.5 + (i % 10) * 21} cy={10.5 + Math.floor(i / 10) * 21} r={8} fill={i < filled ? fill(answer) : REST} />
  ));
  return (
    <svg viewBox="0 0 210 210" width="100%" style={{ maxWidth: 210, display: 'block' }} role="img" aria-label={label}>
      {dots}
    </svg>
  );
}

/**
 * The market buyers' value (outside) against what the pools could absorb (inside), each circle's area
 * true to its value, both resting on the base.
 */
export function NestedCircles({ holders, depth, answer, label }: { holders: number; depth: number; answer: Answer | null; label: string }) {
  const W = 260;
  const R = 125;
  const big = Math.max(holders, depth, 1e-9);
  const r = (v: number) => Math.max(R * Math.sqrt(Math.max(v, 0) / big), 3);
  const items = [
    { value: holders, name: 'market buyers', r: r(holders), fillColour: answer ? colour[answer] : colour.faint },
    { value: depth, name: 'the pools', r: r(depth), fillColour: colour.soft },
  ].sort((a, b) => b.r - a.r);
  const [outer, inner] = items as [(typeof items)[number], (typeof items)[number]];
  // The outer label sits near the outer circle's top when the inner circle leaves room for it, otherwise
  // above the circles on the field; the inner label at its centre when it fits, otherwise just above it.
  const room = 2 * (outer.r - inner.r) >= 64;
  const head = room ? 0 : 54;
  const base = head + 2 * R + 2;
  const top = base - 2 * outer.r;
  const outerY = room ? top + Math.min(outer.r * 0.45, 56) : 30;
  const outerFill = room ? colour.night : colour.ink;
  const innerY = inner.r >= 40 ? base - inner.r + 4 : base - 2 * inner.r - 22;
  const text = { fontFamily: font.figure, textAnchor: 'middle' as const };
  const small = { fontFamily: font.sans, textAnchor: 'middle' as const, fontSize: chartType.label };
  return (
    <svg viewBox={`0 0 ${W} ${base}`} width="100%" style={{ maxWidth: W, display: 'block' }} role="img" aria-label={label}>
      <circle cx={W / 2} cy={base - outer.r} r={outer.r} fill={outer.fillColour} />
      <circle cx={W / 2} cy={base - inner.r} r={inner.r} fill={inner.fillColour} stroke={colour.night} strokeOpacity={0.35} strokeWidth={1.5} />
      <text {...text} fill={outerFill} x={W / 2} y={outerY} fontSize={30}>
        {usd(outer.value)}
      </text>
      <text {...small} fill={outerFill} x={W / 2} y={outerY + 18}>
        {outer.name}
      </text>
      <text {...text} fill={colour.night} x={W / 2} y={innerY} fontSize={22}>
        {usd(inner.value)}
      </text>
      <text {...small} fill={colour.night} x={W / 2} y={innerY + 16}>
        {inner.name}
      </text>
    </svg>
  );
}

/** Turnover: one filled ring is the pool's value; each open ring one more pool's worth traded in 24 hours. */
export function Rings({ turnover, label }: { turnover: number; label: string }) {
  const shown = Math.min(Math.max(Math.round(turnover), 1), 100);
  const perRow = 17;
  const rows = Math.ceil(shown / perRow);
  return (
    <svg
      viewBox={`0 0 ${perRow * 14} ${rows * 14}`}
      width="100%"
      style={{ maxWidth: perRow * 14, display: 'block' }}
      role="img"
      aria-label={label}
    >
      {Array.from({ length: shown }, (_, i) => (
        <circle
          key={i}
          cx={7 + (i % perRow) * 14}
          cy={7 + Math.floor(i / perRow) * 14}
          r={5.2}
          fill={i === 0 ? colour.ink : 'none'}
          stroke={i === 0 ? colour.ink : colour.faint}
          strokeWidth={1.4}
        />
      ))}
    </svg>
  );
}

export const ringsCaption = (turnover: number) =>
  turnover > 100 ? `100 of ${count(turnover)} rings shown` : null;

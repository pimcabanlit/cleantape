// Packs circles of given radii tightly around the first, largest one, for the tape's bubbles
// (look-and-feel.md, Charts: Bubbles). Pure and deterministic, so it is tested. With the 20 circles of a
// tape, trying every spot that touches two placed circles is quick enough (about 20³ tries).

export interface Placed {
  x: number;
  y: number;
  r: number;
}

const EPS = 1e-6;

function overlaps(x: number, y: number, r: number, placed: Placed[], gap: number): boolean {
  for (const p of placed) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < p.r + r + gap - EPS) return true;
  }
  return false;
}

/** The (up to two) centres for a circle of radius `r` touching both `a` and `b` with `gap` between. */
function touching(a: Placed, b: Placed, r: number, gap: number): [number, number][] {
  const da = a.r + r + gap;
  const db = b.r + r + gap;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d < EPS || d > da + db || d < Math.abs(da - db)) return [];
  const along = (da * da - db * db + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, da * da - along * along));
  const mx = a.x + (dx * along) / d;
  const my = a.y + (dy * along) / d;
  return [
    [mx + (dy * h) / d, my - (dx * h) / d],
    [mx - (dy * h) / d, my + (dx * h) / d],
  ];
}

/**
 * Centres for circles of radii `radii`, in the order given (largest first packs best). Each circle
 * after the second goes to the free spot touching two others that is nearest the first circle's
 * centre. `gap` is the space between neighbours.
 */
export function pack(radii: number[], gap = 0): Placed[] {
  const placed: Placed[] = [];
  for (const r of radii) {
    if (placed.length === 0) {
      placed.push({ x: 0, y: 0, r });
      continue;
    }
    if (placed.length === 1) {
      placed.push({ x: placed[0]!.r + r + gap, y: 0, r });
      continue;
    }
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        for (const [x, y] of touching(placed[i]!, placed[j]!, r, gap)) {
          const d = Math.hypot(x, y);
          if (d < bestD - EPS && !overlaps(x, y, r, placed, gap)) {
            best = [x, y];
            bestD = d;
          }
        }
      }
    }
    // Two placed circles always leave a free spot touching both, so `best` is found; the fallback
    // (to the right of everything) only guards against rounding.
    if (!best) best = [Math.max(...placed.map((p) => p.x + p.r)) + r + gap, 0];
    placed.push({ x: best[0], y: best[1], r });
  }
  return placed;
}

/** The smallest box holding every circle: `[minX, minY, width, height]`. */
export function bounds(placed: Placed[]): [number, number, number, number] {
  if (placed.length === 0) return [0, 0, 0, 0];
  const minX = Math.min(...placed.map((p) => p.x - p.r));
  const minY = Math.min(...placed.map((p) => p.y - p.r));
  const maxX = Math.max(...placed.map((p) => p.x + p.r));
  const maxY = Math.max(...placed.map((p) => p.y + p.r));
  return [minX, minY, maxX - minX, maxY - minY];
}

// Night chart tokens, from docs/look-and-feel.md (Colour, Type, Shapes). A test checks every colour
// here against that page's table, so the page stays the source of truth.

export const colour = {
  night: '#0F0C29',
  dusk: '#1E1A45',
  dawn: '#302B63',
  panel: 'rgba(255,255,255,.06)',
  panelStrong: 'rgba(255,255,255,.12)',
  guide: 'rgba(255,255,255,.3)',
  outline: '#9894D0',
  input: 'rgba(15,12,41,.55)',
  ink: '#FFFFFF',
  soft: '#CBC8EC',
  faint: '#AEAADD',
  few: '#FF6B81',
  mixed: '#FFBF73',
  spread: '#61FEC3',
  link: '#A9A5FF',
  button: '#5C4FD6',
  key: '#FFF100',
} as const;

export const field = `linear-gradient(135deg, ${colour.night} 0%, ${colour.dusk} 55%, ${colour.dawn} 100%)`;

export const font = {
  sans: "'Outfit', system-ui, sans-serif",
  figure: "'Barlow Condensed', 'Outfit', sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace",
} as const;

export const radius = { pill: 999, card: 16, control: 12, bar: 7 } as const;

/** `measure` caps a line of running text at about 70 characters (Outfit's average letter is about two-thirds of a ch) (ui-guide layout, Rule 5). */
export const layout = { gutter: 'max(3vw, 16px)', content: 1180, measure: '46ch' } as const;

export const motionMs = 180;

/** Sizes inside the SVG charts, in the chart's own units (it draws at about 1:1): labels are never under 14. */
export const chartType = { label: 14 } as const;

/** The token names as they appear in look-and-feel.md (`--panel-strong` and so on). */
export const cssName: Record<keyof typeof colour, string> = {
  night: '--night',
  dusk: '--dusk',
  dawn: '--dawn',
  panel: '--panel',
  panelStrong: '--panel-strong',
  guide: '--guide',
  outline: '--outline',
  input: '--input',
  ink: '--ink',
  soft: '--soft',
  faint: '--faint',
  few: '--few',
  mixed: '--mixed',
  spread: '--spread',
  link: '--link',
  button: '--button',
  key: '--key',
};

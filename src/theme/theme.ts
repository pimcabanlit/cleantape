import type { CSSProperties } from 'react';
import { createTheme } from '@mui/material/styles';
import { colour, cssName, field, font, layout, motionMs, radius } from './tokens';

/** The three answer colours, one meaning each (look-and-feel.md, Rules 3). */
export type Answer = 'few' | 'mixed' | 'spread';

declare module '@mui/material/styles' {
  interface Palette {
    few: Palette['primary'];
    mixed: Palette['primary'];
    spread: Palette['primary'];
    night: { night: string; dusk: string; dawn: string; panel: string; panelStrong: string; guide: string; outline: string; input: string; key: string; link: string };
  }
  interface PaletteOptions {
    few?: PaletteOptions['primary'];
    mixed?: PaletteOptions['primary'];
    spread?: PaletteOptions['primary'];
    night?: Palette['night'];
  }
  interface TypographyVariants {
    figureXL: CSSProperties;
    figureL: CSSProperties;
    figureM: CSSProperties;
    figureS: CSSProperties;
    mono: CSSProperties;
    label: CSSProperties;
    titleStrong: CSSProperties;
    subtitle: CSSProperties;
    control: CSSProperties;
    pill: CSSProperties;
    pillLarge: CSSProperties;
    field: CSSProperties;
  }
  interface TypographyVariantsOptions {
    figureXL?: CSSProperties;
    figureL?: CSSProperties;
    figureM?: CSSProperties;
    figureS?: CSSProperties;
    mono?: CSSProperties;
    label?: CSSProperties;
    titleStrong?: CSSProperties;
    subtitle?: CSSProperties;
    control?: CSSProperties;
    pill?: CSSProperties;
    pillLarge?: CSSProperties;
    field?: CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    figureXL: true;
    figureL: true;
    figureM: true;
    figureS: true;
    mono: true;
    label: true;
    titleStrong: true;
    subtitle: true;
    control: true;
    pill: true;
    pillLarge: true;
    field: true;
  }
}

const figure = (size: string): CSSProperties => ({
  fontFamily: font.figure,
  fontWeight: 300,
  fontSize: size,
  lineHeight: 1,
  fontVariantNumeric: 'tabular-nums',
  color: colour.ink,
});

const focusRing = { outline: `2px solid ${colour.link}`, outlineOffset: 2 };

/** A state layer: white at a fixed strength over whatever fill a control has (look-and-feel.md, States). */
const layer = (tint: string) => `linear-gradient(${tint}, ${tint})`;
/** Pressed is stronger than hover and shows at once (ui-guide interaction, Rule 7). */
const pressed = { backgroundImage: layer(colour.panelStrong), transition: 'none' };

const rootVars = Object.fromEntries(
  (Object.keys(colour) as (keyof typeof colour)[]).map((k) => [cssName[k], colour[k]]),
);

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: colour.button, contrastText: colour.ink },
    secondary: { main: colour.link, contrastText: colour.night },
    few: { main: colour.few, contrastText: colour.night },
    mixed: { main: colour.mixed, contrastText: colour.night },
    spread: { main: colour.spread, contrastText: colour.night },
    night: {
      night: colour.night,
      dusk: colour.dusk,
      dawn: colour.dawn,
      panel: colour.panel,
      panelStrong: colour.panelStrong,
      guide: colour.guide,
      outline: colour.outline,
      input: colour.input,
      key: colour.key,
      link: colour.link,
    },
    // CleanTape shows no status by colour alone and has no red: notices about the service are neutral
    // status notes (look-and-feel.md, Components). These keep MUI's stock red, orange, blue and green out
    // if a component ever asks for them, and never borrow an answer colour.
    error: { main: colour.ink, contrastText: colour.night },
    warning: { main: colour.ink, contrastText: colour.night },
    info: { main: colour.ink, contrastText: colour.night },
    success: { main: colour.ink, contrastText: colour.night },
    text: { primary: colour.ink, secondary: colour.soft, disabled: colour.faint },
    background: { default: colour.night, paper: colour.panel },
    divider: colour.guide,
  },
  shape: { borderRadius: radius.control },
  // The type scale (look-and-feel.md, Type): Outfit at 14, 15, 16, 17, 20 and 24px, and the page title
  // from 32 to 52px; Barlow Condensed for figures; IBM Plex Mono at 14 and 15px. Components pick a variant
  // and never set a size or weight of their own (ui-guide typography, Rules 1 and 2).
  typography: {
    fontFamily: font.sans,
    h1: {
      fontWeight: 500,
      fontSize: 'clamp(32px, 6vw, 52px)',
      lineHeight: 1.04,
      letterSpacing: '-0.025em',
      textWrap: 'balance',
      color: colour.ink,
    },
    h2: { fontWeight: 500, fontSize: 24, lineHeight: 1.2, letterSpacing: '-0.01em', color: colour.ink },
    h3: { fontWeight: 500, fontSize: 20, lineHeight: 1.3, color: colour.ink },
    // The same size as h3, emphasized: a token's symbol, a scorecard row's name, the forward test's result.
    titleStrong: { fontFamily: font.sans, fontWeight: 600, fontSize: 20, lineHeight: 1.3, color: colour.ink },
    // A small heading inside a card or a drawer ("What lowered the confidence").
    subtitle: { fontFamily: font.sans, fontWeight: 500, fontSize: 16, lineHeight: 1.4, color: colour.ink },
    body1: { fontSize: 17, lineHeight: 1.5, color: colour.soft },
    body2: { fontSize: 15, lineHeight: 1.5, color: colour.soft },
    button: { fontWeight: 600, fontSize: 16, textTransform: 'none' },
    label: { fontFamily: font.sans, fontSize: 14, lineHeight: 1.4, color: colour.faint },
    // Nav items and other controls that aren't MUI buttons: the button's size at the normal weight.
    control: { fontFamily: font.sans, fontWeight: 400, fontSize: 16, lineHeight: 1.25 },
    // Answer pills: 15px in rows, 17px on a check (look-and-feel.md, Components: Answer pill).
    pill: { fontFamily: font.sans, fontWeight: 600, fontSize: 15, lineHeight: 1.2 },
    pillLarge: { fontFamily: font.sans, fontWeight: 600, fontSize: 17, lineHeight: 1.2 },
    mono: { fontFamily: font.mono, fontSize: 14, lineHeight: 1.4, color: colour.faint },
    // What a visitor types into an address field.
    field: { fontFamily: font.mono, fontSize: 15, lineHeight: 1.4, color: colour.ink },
    figureXL: figure('clamp(80px, 14vw, 112px)'),
    figureL: figure('56px'),
    figureM: figure('34px'),
    figureS: figure('24px'),
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': rootVars,
        html: { colorScheme: 'dark', backgroundColor: colour.night },
        body: { background: field, backgroundAttachment: 'fixed', minHeight: '100vh', color: colour.soft },
        a: { color: colour.link },
        // Emphasis inside running text is the <strong> element at weight 600 (ui-guide typography, Rule 9).
        strong: { fontWeight: 600, color: colour.ink },
        // Hover on a link thickens its underline, so hover is never colour alone.
        'a:hover': { textDecorationThickness: '2px' },
        // Every control shows a press: a stronger white layer, with no fade (ui-guide interaction, Rule 7).
        'a[href]:active, button:not(:disabled):active, summary:active': pressed,
        // Running text stops at about 70 characters a line at every width (look-and-feel.md, Shapes).
        p: { maxWidth: layout.measure },
        'a:focus-visible, button:focus-visible, input:focus-visible, summary:focus-visible': focusRing,
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { transition: 'none !important', animation: 'none !important' },
        },
      },
    },
    MuiTypography: {
      defaultProps: {
        variantMapping: {
          figureXL: 'span',
          figureL: 'span',
          figureM: 'span',
          figureS: 'span',
          mono: 'span',
          label: 'span',
          titleStrong: 'p',
          subtitle: 'h3',
          control: 'span',
          pill: 'span',
          pillLarge: 'span',
          field: 'span',
        },
      },
    },
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: { root: { '&.Mui-focusVisible': focusRing } },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          minHeight: 48,
          paddingInline: 22,
          borderRadius: radius.control,
          transition: `background-color ${motionMs}ms, color ${motionMs}ms`,
        },
        // A filled button lightens a little on hover and more on press, with white over it; white words
        // stay at least 4.6:1 (MUI's own hover darkens it, which reads as dimming on the night field).
        contained: {
          '&:hover': { backgroundColor: colour.button, backgroundImage: layer(colour.panel) },
          '&:active': pressed,
          // A check under way is not an unavailable button: it keeps its fill and white words beside the
          // spinner, so "Checking…" reads at the same contrast as "Check" (ui-guide usability, Rule 11).
          '&.MuiButton-loading.Mui-disabled': { color: colour.ink, backgroundColor: colour.button },
        },
        // Every secondary action (ui-guide usability, Rules 4 and 13): ink words on a guide edge, the same
        // on every page, so only the one filled button in view reads as the main action.
        outlined: {
          color: colour.ink,
          borderColor: colour.guide,
          '&:hover': { borderColor: colour.ink, backgroundColor: colour.panel },
        },
      },
    },
    MuiLink: {
      defaultProps: { underline: 'always' },
      styleOverrides: { root: { color: colour.link, textUnderlineOffset: 3 } },
    },
  },
});

export const page = {
  maxWidth: layout.content,
  marginInline: 'auto',
  paddingInline: layout.gutter,
} as const;

export const dottedRule = `2px dotted ${colour.guide}`;

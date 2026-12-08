import Box from '@mui/material/Box';
import type { Answer } from '../theme/theme';
import { colour, radius } from '../theme/tokens';

function WarningIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flex: 'none' }}>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M12 7v6.5M12 16.6v.4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

type Props =
  | { kind: 'answer'; answer: Answer; children: string; size?: 'row' | 'check' }
  | { kind: 'confidence' | 'none'; children: string; size?: 'row' | 'check' };

/**
 * A pill carries its words, never colour alone: solid in its answer's colour, coral with a warning
 * circle; an amber outline qualifies an answer; a dashed white outline means no data.
 */
export function AnswerPill(props: Props) {
  const fontSize = props.size === 'check' ? 17 : 15;
  const base = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 0.75,
    minHeight: 30,
    px: 1.5,
    borderRadius: `${radius.pill}px`,
    fontWeight: 600,
    fontSize,
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
  } as const;
  if (props.kind === 'answer') {
    return (
      <Box component="span" sx={{ ...base, backgroundColor: colour[props.answer], color: colour.night }}>
        {props.answer === 'few' && <WarningIcon />}
        {props.children}
      </Box>
    );
  }
  if (props.kind === 'confidence') {
    return (
      <Box component="span" sx={{ ...base, border: `2px solid ${colour.mixed}`, color: colour.mixed }}>
        {props.children}
      </Box>
    );
  }
  return (
    <Box component="span" sx={{ ...base, border: `2px dashed ${colour.soft}`, color: colour.ink }}>
      {props.children}
    </Box>
  );
}

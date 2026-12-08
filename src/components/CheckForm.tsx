import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { cleanSearch, isAddress } from '../../shared/validate';
import { colour, font, radius } from '../theme/tokens';

/** One mono input and a Check button (look-and-feel.md, Components: Search). */
export function CheckForm({ label = 'A mint address' }: { label?: string }) {
  const navigate = useNavigate();
  const id = useId();
  const [value, setValue] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const q = cleanSearch(value);
    if (q && isAddress(q)) {
      setMessage(null);
      navigate(`/token/${q}`);
      return;
    }
    setMessage(
      q
        ? 'Paste the token’s mint address. Search by name comes with the token check, so look-alike symbols can be told apart.'
        : 'Paste a Solana mint address to check.',
    );
  }

  return (
    <Box component="form" onSubmit={onSubmit} noValidate role="search" sx={{ width: '100%' }}>
      <Box component="label" htmlFor={id} sx={{ display: 'block', mb: 1 }}>
        <Typography variant="label">{label}</Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
        <Box
          component="input"
          id={id}
          value={value}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
          placeholder="Paste a mint address"
          autoComplete="off"
          spellCheck={false}
          maxLength={64}
          aria-describedby={message ? `${id}-msg` : undefined}
          sx={{
            flex: '1 1 260px',
            minWidth: 0,
            height: 52,
            px: 2,
            fontFamily: font.mono,
            fontSize: 15,
            color: colour.ink,
            backgroundColor: 'rgba(15,12,41,.55)',
            border: `1px solid ${colour.guide}`,
            borderRadius: `${radius.control}px`,
            '&::placeholder': { color: colour.faint, opacity: 1 },
          }}
        />
        <Button type="submit" variant="contained" color="primary" sx={{ flex: { xs: '1 1 100%', sm: 'none' }, minHeight: 52 }}>
          Check
        </Button>
      </Box>
      {message && (
        <Typography id={`${id}-msg`} role="status" variant="body2" sx={{ mt: 1 }}>
          {message}
        </Typography>
      )}
    </Box>
  );
}

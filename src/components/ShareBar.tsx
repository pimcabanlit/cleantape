import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { postText, xPostUrl } from '../../shared/share';
import { colour } from '../theme/tokens';

const outlined = { color: colour.ink, borderColor: colour.guide, '&:hover': { borderColor: colour.soft, backgroundColor: colour.panel } } as const;

/**
 * Share a check or a tape: copy its share link (which unfurls with its card), or open X with the finding,
 * the attribution and the link filled in. Nothing is posted until the visitor posts it.
 */
export function ShareBar({ path, finding, label }: { path: string; finding: string; label: string }) {
  const url = `${window.location.origin}${path}`;
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
  };
  return (
    <Box component="section" aria-label={label} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
      <Button variant="outlined" onClick={onCopy} sx={outlined}>
        {copy === 'copied' ? 'Link copied' : 'Copy share link'}
      </Button>
      <Button variant="outlined" href={xPostUrl(postText(finding), url)} target="_blank" rel="noopener noreferrer" sx={outlined}>
        Post on X
      </Button>
      <Typography variant="label" role="status" sx={{ overflowWrap: 'anywhere' }}>
        {copy === 'failed' ? `Couldn't copy. The link: ${url}` : copy === 'copied' ? 'The link shows this finding as a card.' : ''}
      </Typography>
    </Box>
  );
}

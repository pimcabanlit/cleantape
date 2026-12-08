import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useParams } from 'react-router';
import { isAddress } from '../../shared/validate';
import { AnswerPill } from '../components/AnswerPill';
import { CheckForm } from '../components/CheckForm';
import { Notice } from '../components/Notice';
import { Panel } from '../components/Panel';
import { usePageTitle } from '../usePageTitle';
import { page } from '../theme/theme';

const questions = [
  { id: 'activity', title: 'Who is trading it?', holding: 'The trade sample and the pool’s counts go here.' },
  { id: 'exit', title: 'Could the big holders get out?', holding: 'The top holders against the pools’ depth go here.' },
];

/** A token check (`/token/:mint`). Placeholder until Phase 4, task 1. */
export function TokenPage() {
  const { mint } = useParams();
  usePageTitle('Token check');
  const valid = mint !== undefined && isAddress(mint);

  if (!mint) {
    return (
      <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
        <Typography variant="h1" sx={{ mb: 3 }}>
          Check a token
        </Typography>
        <Box sx={{ maxWidth: 744 }}>
          <CheckForm />
        </Box>
      </Box>
    );
  }

  return (
    <>
      <Notice>Placeholder: the token check is built in Phase 4. CleanTape has not read anything about this token.</Notice>
      <Box sx={{ ...page, pt: { xs: 4, md: 8 } }}>
        <Typography variant="label" component="p" sx={{ mb: 1.5 }}>
          Token check
        </Typography>
        {valid ? (
          <>
            <Typography variant="h1" sx={{ mb: 1.5 }}>
              Two questions about this token
            </Typography>
            <Typography variant="mono" component="p" sx={{ wordBreak: 'break-all', mb: 4 }}>
              {mint}
            </Typography>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
              {questions.map((q) => (
                <Panel key={q.id}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                    <Typography variant="h2">{q.title}</Typography>
                    <AnswerPill kind="none">No answer yet</AnswerPill>
                  </Box>
                  <Typography>{q.holding}</Typography>
                </Panel>
              ))}
            </Box>
          </>
        ) : (
          <>
            <Typography variant="h1" sx={{ mb: 2 }}>
              That isn't a Solana mint address
            </Typography>
            <Typography sx={{ mb: 3 }}>A mint address is 32 to 44 letters and digits. Paste it again to check.</Typography>
            <Box sx={{ maxWidth: 744 }}>
              <CheckForm />
            </Box>
          </>
        )}
      </Box>
    </>
  );
}

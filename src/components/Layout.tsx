import Box from '@mui/material/Box';
import { Outlet } from 'react-router';
import { Footer } from './Footer';
import { TopBar } from './TopBar';
import { colour } from '../theme/tokens';

export function Layout() {
  return (
    <>
      <Box
        component="a"
        href="#main"
        sx={{
          position: 'absolute',
          insetInlineStart: 8,
          top: -48,
          zIndex: 10,
          backgroundColor: colour.button,
          color: colour.ink,
          px: 2,
          py: 1.25,
          borderRadius: 1.5,
          '&:focus': { top: 8 },
        }}
      >
        Skip to content
      </Box>
      <TopBar />
      <Box component="main" id="main" tabIndex={-1} sx={{ outline: 'none' }}>
        <Outlet />
      </Box>
      <Footer />
    </>
  );
}

import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { Layout } from './components/Layout';
import { MethodPage } from './pages/MethodPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { TapePage } from './pages/TapePage';
import { TokenPage } from './pages/TokenPage';
import { WalletPage } from './pages/WalletPage';
import { theme } from './theme/theme';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <TapePage /> },
      { path: '/tape/:date', element: <TapePage /> },
      { path: '/token', element: <TokenPage /> },
      { path: '/token/:mint', element: <TokenPage /> },
      { path: '/wallet', element: <WalletPage /> },
      { path: '/method', element: <MethodPage /> },
      // Local development only: recording the forward test's locks on Solana (src/dev/LockMemoPage.tsx).
      // `import.meta.env.DEV` is false in a build, so the route and its chunk are left out of the site.
      ...(import.meta.env.DEV
        ? [{ path: '/dev/lock-memo', lazy: async () => ({ Component: (await import('./dev/LockMemoPage')).LockMemoPage }) }]
        : []),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

const router = createBrowserRouter(routes);

export function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}

import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { Analytics } from '@vercel/analytics/react';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { pathOnly } from './analytics';
import { Layout } from './components/Layout';
import { MethodPage } from './pages/MethodPage';
import { ErrorPage } from './pages/ErrorPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { TapePage } from './pages/TapePage';
import { TokenPage } from './pages/TokenPage';
import { WalletPage } from './pages/WalletPage';
import { theme } from './theme/theme';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      {
        // A page that fails to render shows the error page inside the site's own frame (nav, footer).
        errorElement: <ErrorPage />,
        children: [
          { path: '/', element: <TapePage /> },
          { path: '/tape/:date', element: <TapePage /> },
          { path: '/token', element: <TokenPage /> },
          { path: '/token/:mint', element: <TokenPage /> },
          { path: '/wallet', element: <WalletPage /> },
          { path: '/method', element: <MethodPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

const router = createBrowserRouter(routes);

export function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <RouterProvider router={router} />
      {/* Page views for Vercel Web Analytics: no cookie, no IP address kept (the Method page's privacy note). */}
      <Analytics beforeSend={pathOnly} />
    </ThemeProvider>
  );
}

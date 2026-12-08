// @vitest-environment jsdom
// Every route renders its page inside the layout: one h1, the footer's attribution and disclaimer.
import { ThemeProvider } from '@mui/material/styles';
import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from '../src/App';
import { theme } from '../src/theme/theme';

afterEach(cleanup);

function show(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
}

const paths = [
  '/',
  '/tape/2026-12-08',
  '/token',
  '/token/So11111111111111111111111111111111111111112',
  '/token/not-a-mint',
  '/wallet',
  '/method',
  '/nowhere',
];

describe('pages', () => {
  for (const path of paths) {
    it(`${path} has one h1, the attribution and the disclaimer`, () => {
      show(path);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(screen.getByRole('link', { name: /CoinGecko API/i }).getAttribute('href')).toBe('https://www.coingecko.com/en/api');
      expect(document.body.textContent).toMatch(/not financial advice/i);
    });
  }
});

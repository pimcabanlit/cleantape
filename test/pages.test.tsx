// @vitest-environment jsdom
// Every route renders its page inside the layout: one h1, the footer's attribution and disclaimer.
import { ThemeProvider } from '@mui/material/styles';
import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../src/App';
import { theme } from '../src/theme/theme';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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

describe('a page that fails to render', () => {
  it("shows the site's own error page inside the layout, with Reload, and never the error itself", () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken(): never {
      throw new Error('Failed to fetch dynamically imported module: /assets/secret-path.js');
    }
    // The real route tree with one page swapped for one that throws, so the error element under test is
    // the one the site ships.
    const swap = (list: RouteObject[]): RouteObject[] =>
      list.map((r) => ({ ...r, ...(r.path === '/wallet' ? { element: <Broken /> } : {}), ...(r.children ? { children: swap(r.children) } : {}) }) as RouteObject);
    const router = createMemoryRouter(swap(routes), { initialEntries: ['/wallet'] });
    render(
      <ThemeProvider theme={theme}>
        <RouterProvider router={router} />
      </ThemeProvider>,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe("This page couldn't load");
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /CoinGecko API/i })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/secret-path|dynamically imported|Hey developer/);
  });
});

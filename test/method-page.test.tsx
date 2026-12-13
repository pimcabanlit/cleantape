// @vitest-environment jsdom
// The Method page's scorecard: the total as the title, every validation token with what it tests, both
// expected answers, what CleanTape said in words (never colour alone), each verdict, the misses named
// with their reasons, and a link to check each token today.
import { ThemeProvider } from '@mui/material/styles';
import { cleanup, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { SCORECARD } from '../shared/scorecard';
import { routes } from '../src/App';
import { said, scorecardFigures, scorecardLine, scorecardTitle } from '../src/method/words';
import { theme } from '../src/theme/theme';

afterEach(cleanup);

function show() {
  const router = createMemoryRouter(routes, { initialEntries: ['/method'] });
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
}

describe('the scorecard words', () => {
  it('says what CleanTape said in its own words', () => {
    expect(said('few wallets, high')).toEqual({ words: 'Mostly a few wallets', answer: 'few', confidence: 'High confidence' });
    expect(said('spread, medium')).toEqual({ words: 'Spread across many traders', answer: 'spread', confidence: 'Medium confidence' });
    expect(said('thin, high')).toEqual({ words: 'Thin', answer: 'few', confidence: 'High confidence' });
    expect(said('no label, low')).toEqual({ words: 'No label', answer: null, confidence: 'Low confidence' });
  });

  it('leads with the total and counts the misses', () => {
    expect(scorecardTitle()).toBe('14 of 17 answers right');
    expect(scorecardLine()).toMatch(/^12 Solana tokens with known stories/);
    expect(scorecardLine()).toMatch(/written on Dec 6, before CleanTape computed anything/);
    expect(scorecardLine()).toMatch(/2 missed and 1 unclear, each with the reason\.$/);
  });

  it('gives the totals as figures beside the title, the misses included', () => {
    expect(scorecardFigures()).toEqual([
      { value: '14', label: 'answers right' },
      { value: '2', label: 'missed' },
      { value: '1', label: 'unclear' },
    ]);
  });
});

describe('the Method page', () => {
  it('shows the scorecard with every token, its answers and its verdicts', () => {
    show();
    expect(screen.getByRole('heading', { level: 2, name: 'The scorecard: 14 of 17 answers right' })).toBeTruthy();
    const list = screen.getByRole('list', { name: /Each token, what was expected and what CleanTape said/ });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(SCORECARD.length);
    SCORECARD.forEach((r, i) => {
      const item = within(items[i]!);
      expect(item.getByRole('heading', { level: 3, name: r.token })).toBeTruthy();
      expect(item.getByText(r.tests)).toBeTruthy();
      expect(item.getByText(r.why)).toBeTruthy();
      expect(item.getByRole('link', { name: 'Check it today' }).getAttribute('href')).toBe(`/token/${r.mint}`);
      expect(items[i]!.textContent).toContain(`Expected: ${r.activity.expected}`);
      expect(items[i]!.textContent).toContain(said(r.activity.got).words);
    });
    expect(screen.getAllByText('Right')).toHaveLength(14);
    expect(screen.getAllByText('Missed')).toHaveLength(2);
    expect(screen.getAllByText('Unclear')).toHaveLength(1);
    expect(screen.getAllByText('Not scored')).toHaveLength(7);
  });

  it('links the full methodology and validation set, and keeps the privacy note', () => {
    show();
    expect(screen.getByRole('link', { name: 'the methodology' }).getAttribute('href')).toMatch(/docs\/methodology\.md$/);
    expect(screen.getByRole('link', { name: 'the validation set' }).getAttribute('href')).toMatch(/docs\/validation\.md$/);
    expect(screen.getByRole('heading', { level: 2, name: 'What CleanTape keeps' })).toBeTruthy();
  });
});

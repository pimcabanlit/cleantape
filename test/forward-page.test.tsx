// @vitest-environment jsdom
// The forward test on the Method page and the tape page (docs/forward-test.md): the result in plain words
// whatever it shows, interim until every counted day is graded, the tokens left out named, an untrusted
// symbol shown as text, and the committed forward-test/result.json on the page.
import { ThemeProvider } from '@mui/material/styles';
import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import type { ForwardFile } from '../shared/forward-files';
import { routes } from '../src/App';
import { FORWARD, ForwardTest } from '../src/components/ForwardTest';
import { ForwardLine } from '../src/pages/TapePage';
import {
  forwardActivity,
  forwardDays,
  forwardFigures,
  forwardIntro,
  forwardLeftOut,
  forwardLine,
  forwardNumbers,
  forwardPlain,
  forwardSecondary,
  forwardTitle,
} from '../src/method/forward';
import { theme } from '../src/theme/theme';

afterEach(cleanup);

const waiting: ForwardFile = {
  days: [],
  graded: 0,
  left: [],
  primary: { n: 0, rho: null, p: null, supported: false },
  secondary: { thin: { n: 0, collapsed: 0 }, others: { n: 0, collapsed: 0 }, p: null },
  activity: [],
  daysGraded: [],
  daysWaiting: [
    { day: '2026-12-09', why: 'not_graded' },
    { day: '2026-12-10', why: 'not_graded' },
    { day: '2026-12-11', why: 'not_graded' },
  ],
  calls: [],
};

const interim: ForwardFile = {
  ...waiting,
  days: ['2026-12-09', '2026-12-10'],
  graded: 39,
  left: [
    { day: '2026-12-09', symbol: 'ABC', why: 'no_start' },
    { day: '2026-12-10', symbol: '<img src=x onerror=alert(1)>', why: 'no_exit_ratio' },
    { day: '2026-12-10', symbol: 'XYZ', why: 'no_exit_ratio' },
  ],
  primary: { n: 37, rho: -0.214, p: 0.1012, supported: false },
  secondary: { thin: { n: 27, collapsed: 9 }, others: { n: 10, collapsed: 2 }, p: 0.2731 },
  activity: [
    { label: 'few_wallets', n: 3, medianChange: -0.62 },
    { label: 'spread', n: 30, medianChange: -0.18 },
  ],
  daysGraded: ['2026-12-09', '2026-12-10'],
  daysWaiting: [{ day: '2026-12-11', why: 'not_graded' }],
};

const supported: ForwardFile = {
  ...interim,
  primary: { n: 53, rho: -0.31, p: 0.012, supported: true },
  daysGraded: ['2026-12-09', '2026-12-10', '2026-12-11'],
  daysWaiting: [],
};

describe('the forward test words', () => {
  it('says there is nothing yet before the first grade', () => {
    expect(forwardTitle(waiting)).toBe('The forward test: waiting for its first grade');
    expect(forwardPlain(waiting)).toBeNull();
    expect(forwardNumbers(waiting)).toBeNull();
    expect(forwardLine(waiting)).toBeNull();
    expect(forwardDays(waiting)).toBe('Still to come: the tapes of Dec 9, Dec 10 and Dec 11, each graded 72 hours after it was made.');
    expect(forwardIntro()).toMatch(/The test counts the tapes of Dec 9, Dec 10 and Dec 11\.$/);
    expect(forwardFigures(waiting).map((f) => f.value)).toEqual(['0 of 3', '0', '72']);
  });

  it('gives where the test stands as figures beside its title', () => {
    expect(forwardFigures(interim)).toEqual([
      { value: '2 of 3', label: 'days graded' },
      { value: String(interim.graded), label: 'tokens graded' },
      { value: '72', label: 'hours from lock to grade' },
    ]);
  });

  it('gives an interim result in plain words, with what is still to come', () => {
    expect(forwardTitle(interim)).toBe('The forward test so far: no clear link yet between the exit ratio and the fall');
    expect(forwardTitle({ ...interim, daysWaiting: [] })).toBe('The forward test: no clear link between the exit ratio and the fall');
    expect(forwardPlain(interim)).toBe(
      '9 of the 27 tokens called thin (33%) fell by more than half within 72 hours, against 2 of the 10 called tight or deep (20%).',
    );
    expect(forwardNumbers(interim)).toBe(
      "The main test: Spearman's correlation between the exit ratio and the 72-hour price change is −0.21 across 37 tokens, with a one-sided p-value of 0.101 from 10,000 shuffles. Support needs a negative correlation with a p-value under 0.05.",
    );
    expect(forwardSecondary(interim)).toMatch(/0\.273\. With about three times as many thin tokens as others, it is weak\.$/);
    expect(forwardDays(interim)).toBe(
      'Graded: the tapes of Dec 9 and Dec 10. Still to come: the tape of Dec 11, graded 72 hours after it was made, after which this result is final.',
    );
    expect(forwardLeftOut(interim)).toBe(
      'Left out of the main test, as the rules say: ABC (Dec 9): no price at the start; <img src=x onerror=alert(1)> (Dec 10) and XYZ (Dec 10): no exit ratio.',
    );
    expect(forwardActivity(interim)).toBe('Described only, not tested: the median 72-hour change by activity answer: mostly a few wallets −62% (3 tokens), spread across many traders −18% (30 tokens).');
    expect(forwardLine(interim)).toBe(`Forward test so far: ${forwardPlain(interim)}`);
  });

  it('says when the result is final, and when it supports the exit ratio', () => {
    expect(forwardTitle(supported)).toBe('The forward test: higher exit ratios went with bigger falls');
    expect(forwardDays(supported)).toBe('Graded: the tapes of Dec 9, Dec 10 and Dec 11. All three days are graded, so this result is final.');
    expect(forwardLine(supported)).toBe(`Forward test: ${forwardPlain(supported)}`);
  });

  it('says a one-sided comparison when a group is empty', () => {
    const noOthers = { ...interim, secondary: { thin: { n: 5, collapsed: 1 }, others: { n: 0, collapsed: 0 }, p: null } };
    expect(forwardPlain(noOthers)).toBe('1 of the 5 tokens called thin (20%) fell by more than half within 72 hours; no token was called tight or deep.');
    expect(forwardSecondary(noOthers)).toBeNull();
  });
});

function renderSection(result: ForwardFile) {
  render(
    <ThemeProvider theme={theme}>
      <ForwardTest result={result} />
    </ThemeProvider>,
  );
}

describe('the forward test section', () => {
  it('shows an interim result with its notice, its numbers and every link', () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <ForwardTest result={interim} />
      </ThemeProvider>,
    );
    expect(screen.getByRole('heading', { level: 2, name: forwardTitle(interim) })).toBeTruthy();
    expect(screen.getByText(forwardPlain(interim)!)).toBeTruthy();
    expect(screen.getByText(/This is an interim result/)).toBeTruthy();
    expect(screen.getByText(forwardNumbers(interim)!)).toBeTruthy();
    // An untrusted symbol is text, never markup.
    expect(screen.getByText(forwardLeftOut(interim)!)).toBeTruthy();
    expect(container.querySelector('img')).toBeNull();
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      'https://github.com/pimcabanlit/cleantape/blob/main/docs/forward-test.md',
      'https://github.com/pimcabanlit/cleantape/tree/main/forward-test',
      'https://github.com/pimcabanlit/cleantape/blob/main/shared/forward-test.ts',
    ]);
  });

  it('holds the place before the first grade, with no interim notice', () => {
    renderSection(waiting);
    expect(screen.getByRole('heading', { level: 2, name: 'The forward test: waiting for its first grade' })).toBeTruthy();
    expect(screen.queryByText(/This is an interim result/)).toBeNull();
    expect(screen.getByText(forwardDays(waiting))).toBeTruthy();
  });

  it('drops the interim notice once every day is graded', () => {
    renderSection(supported);
    expect(screen.queryByText(/This is an interim result/)).toBeNull();
    expect(screen.getByText(/this result is final/)).toBeTruthy();
  });
});

describe('the committed result on the pages', () => {
  it('is on the Method page', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/method'] });
    render(
      <ThemeProvider theme={theme}>
        <RouterProvider router={router} />
      </ThemeProvider>,
    );
    expect(await screen.findByRole('heading', { level: 2, name: forwardTitle(FORWARD) })).toBeTruthy();
  });

  it('is one line on the tape page once a day is graded, linking to the full result', () => {
    const router = createMemoryRouter([{ path: '/', element: <ForwardLine result={interim} /> }]);
    render(
      <ThemeProvider theme={theme}>
        <RouterProvider router={router} />
      </ThemeProvider>,
    );
    expect(screen.getByText(forwardLine(interim)!, { exact: false })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'The full result' }).getAttribute('href')).toBe('/method#forward-test');
  });

  it('is not on the tape page before the first grade', () => {
    const { container } = render(<ForwardLine result={waiting} />);
    expect(container.textContent).toBe('');
  });
});

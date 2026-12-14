// What a page view sends to Vercel Web Analytics (src/analytics.ts, docs/architecture.md, Privacy).
import { describe, expect, it } from 'vitest';
import { pathOnly } from '../src/analytics';

const view = (url: string) => pathOnly({ type: 'pageview', url }).url;

describe('page views sent to Vercel Web Analytics', () => {
  it('keeps the page as it is', () => {
    expect(view('https://cleantape.vercel.app/token/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')).toBe(
      'https://cleantape.vercel.app/token/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    );
    expect(view('https://cleantape.vercel.app/')).toBe('https://cleantape.vercel.app/');
  });

  it('keeps a utm_ tag, so a shared post can be counted', () => {
    expect(view('https://cleantape.vercel.app/?utm_source=x&utm_campaign=launch')).toBe(
      'https://cleantape.vercel.app/?utm_source=x&utm_campaign=launch',
    );
  });

  it('drops every other query parameter and the hash', () => {
    expect(view('https://cleantape.vercel.app/wallet?address=a-pasted-wallet-address&utm_source=x#privacy')).toBe(
      'https://cleantape.vercel.app/wallet?utm_source=x',
    );
    expect(view('https://cleantape.vercel.app/method#privacy')).toBe('https://cleantape.vercel.app/method');
  });

  it('keeps the kind of event', () => {
    expect(pathOnly({ type: 'event', url: 'https://cleantape.vercel.app/?q=1' })).toEqual({ type: 'event', url: 'https://cleantape.vercel.app/' });
  });
});

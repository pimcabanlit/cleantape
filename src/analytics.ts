import type { BeforeSendEvent } from '@vercel/analytics/react';

/**
 * What a page view sends to Vercel Web Analytics: the page's address with any `utm_` tag kept (so a
 * shared post can be counted) and every other query parameter and the hash dropped. CleanTape puts
 * nothing personal in a link (a wallet address goes in a POST body), so this only guards against a
 * visitor pasting something into the address bar.
 */
export function pathOnly(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  const kept = [...url.searchParams].filter(([name]) => name.startsWith('utm_'));
  url.search = new URLSearchParams(kept).toString();
  url.hash = '';
  return { ...event, url: url.toString() };
}

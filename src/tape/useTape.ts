// Reads a stored tape from the API (architecture.md, How Today's tape flows, step 4). The answer is
// cached at Vercel's CDN, so this costs no CoinGecko call.
import { useEffect, useState } from 'react';
import type { CheckProblem } from '../../shared/check';
import type { TapeView } from '../../shared/tape';

export type TapeState =
  | { status: 'loading' }
  | { status: 'ok'; tape: TapeView }
  | { status: 'problem'; httpStatus: number; problem: CheckProblem };

const FAILED: CheckProblem = { error: 'failed', message: "Couldn't read the tape. Try again in a moment." };

/** `day` is a UTC date from the page's address, or undefined for the latest tape. */
export function useTape(day: string | undefined): TapeState {
  const [state, setState] = useState<TapeState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    (async () => {
      try {
        const response = await fetch(`/api/tape/${encodeURIComponent(day ?? 'latest')}`, {
          signal: controller.signal,
          headers: { accept: 'application/json' },
        });
        const body = (await response.json().catch(() => null)) as (TapeView & Partial<CheckProblem>) | null;
        if (response.ok && body && Array.isArray(body.rows)) setState({ status: 'ok', tape: body });
        else
          setState({
            status: 'problem',
            httpStatus: response.status,
            problem: body && typeof body.message === 'string' && typeof body.error === 'string' ? { error: body.error, message: body.message } : FAILED,
          });
      } catch {
        if (!controller.signal.aborted) setState({ status: 'problem', httpStatus: 0, problem: FAILED });
      }
    })();
    return () => controller.abort();
  }, [day]);

  return state;
}

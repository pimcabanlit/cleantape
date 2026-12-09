// Reads one answer of a token check from the API (architecture.md, How a token check flows, step 1). The
// page asks for both answers at once, so each fills in when it is ready.
import { useEffect, useState } from 'react';
import type { AnswerName, CheckProblem, CheckView } from '../../shared/check';

export type CheckState =
  | { status: 'loading' }
  | { status: 'ok'; view: CheckView }
  | { status: 'problem'; httpStatus: number; problem: CheckProblem };

const FAILED: CheckProblem = { error: 'failed', message: "Couldn't check this token. Try again in a moment." };

export function useCheck(mint: string | null, answer: AnswerName): CheckState {
  const [state, setState] = useState<CheckState>({ status: 'loading' });

  useEffect(() => {
    if (!mint) return;
    const controller = new AbortController();
    setState({ status: 'loading' });
    (async () => {
      try {
        const response = await fetch(`/api/check/${encodeURIComponent(mint)}/${answer}`, {
          signal: controller.signal,
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        });
        const body = (await response.json().catch(() => null)) as (CheckView & Partial<CheckProblem>) | null;
        if (response.ok && body && body.answer === answer) setState({ status: 'ok', view: body });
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
  }, [mint, answer]);

  return state;
}

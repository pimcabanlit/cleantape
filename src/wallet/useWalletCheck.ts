// Runs a wallet check (architecture.md, How a wallet check flows). The address goes in a POST body, never
// in the page's address or a query string, so it stays out of browser history and request logs.
import { useCallback, useRef, useState } from 'react';
import type { CheckProblem } from '../../shared/check';
import type { WalletView } from '../../shared/wallet';

export type WalletState =
  | { status: 'idle' }
  | { status: 'loading'; address: string }
  | { status: 'ok'; address: string; view: WalletView }
  | { status: 'problem'; address: string; httpStatus: number; problem: CheckProblem };

const FAILED: CheckProblem = { error: 'failed', message: "Couldn't check this wallet. Try again in a moment." };

export function useWalletCheck() {
  const [state, setState] = useState<WalletState>({ status: 'idle' });
  const running = useRef<AbortController | null>(null);

  const check = useCallback(async (address: string) => {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setState({ status: 'loading', address });
    try {
      const response = await fetch('/api/wallet', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ address }),
      });
      const body = (await response.json().catch(() => null)) as (WalletView & Partial<CheckProblem>) | null;
      if (controller.signal.aborted) return;
      if (response.ok && body && Array.isArray(body.rows)) setState({ status: 'ok', address, view: body });
      else
        setState({
          status: 'problem',
          address,
          httpStatus: response.status,
          problem: body && typeof body.message === 'string' && typeof body.error === 'string' ? { error: body.error, message: body.message } : FAILED,
        });
    } catch {
      if (!controller.signal.aborted) setState({ status: 'problem', address, httpStatus: 0, problem: FAILED });
    }
  }, []);

  const reset = useCallback(() => {
    running.current?.abort();
    setState({ status: 'idle' });
  }, []);

  return { state, check, reset };
}

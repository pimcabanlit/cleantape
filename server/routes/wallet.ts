// POST /api/wallet with `{"address": "<Solana address>"}`: the wallet check (architecture.md, How a wallet
// check flows). The address travels in the body, never in a URL, so it stays out of request logs and
// browser history; it is not logged, stored or returned (the cache keeps only a hash with the holdings).
//
// In order: the request's shape and the address's shape, before any call or claim; the pauses; one claim
// from the visitor's daily wallet checks (not for the sample wallet, and given back when the holdings
// were already cached, so "check again" finishes a check without counting twice); the holdings through
// the CoinGecko module; then each picked token's answers (server/wallet.ts).
import { isAddress } from '../../shared/validate.js';
import { WALLET_BODY_MAX_BYTES, type WalletView } from '../../shared/wallet.js';
import { claim, giveBack, REFUSAL_MESSAGE, type CapKey, type Refusal } from '../caps.js';
import type { CoingeckoModule } from '../coingecko.js';
import { withDeadline } from '../checks/gather.js';
import type { Db } from '../db/client.js';
import { json, problem } from '../http.js';
import { WALLET_BUDGET_MS, WALLET_IN_FLIGHT_MS } from '../limits.js';
import type { Settings } from '../settings.js';
import { checkHoldings, pickHoldings } from '../wallet.js';
import { visitorCookie, visitorOf } from './check.js';

export interface WalletDeps {
  db: Db;
  settings: Settings;
  cg: () => CoingeckoModule;
  now: () => Date;
  /** The sample wallet's address, which doesn't count against a visitor's wallet checks. */
  sampleWallet: string | null;
  /** Tests only: a shorter time than WALLET_BUDGET_MS. */
  budgetMs?: number;
}

export const WALLET_MESSAGES = {
  bad_request: 'Send the address as JSON: {"address": "…"}.',
  bad_address: "That isn't a Solana wallet address. It is 32 to 44 letters and digits, with no 0, O, I or l.",
  not_found: 'CoinGecko lists no Solana tokens for this address.',
  unreachable: "CoinGecko couldn't be reached. Try again in a minute.",
  unavailable: "Wallet checks aren't available right now. Try again later.",
} as const;

const statusOf = (code: Refusal) => (code === 'per_minute' || code.endsWith('_wallets') || code.endsWith('_checks') ? 429 : 503);

export async function walletRoute(request: Request, deps: WalletDeps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed', message: 'Only POST is allowed here.' }, 405, { allow: 'POST' });
  // JSON only: a cross-site form can't send it without the browser asking first.
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json'))
    return problem(415, 'bad_request', WALLET_MESSAGES.bad_request);
  if (Number(request.headers.get('content-length') ?? 0) > WALLET_BODY_MAX_BYTES) return problem(413, 'bad_request', WALLET_MESSAGES.bad_request);
  const text = await request.text();
  if (new TextEncoder().encode(text).length > WALLET_BODY_MAX_BYTES) return problem(413, 'bad_request', WALLET_MESSAGES.bad_request);
  let address: unknown;
  try {
    address = (JSON.parse(text) as { address?: unknown } | null)?.address;
  } catch {
    return problem(400, 'bad_request', WALLET_MESSAGES.bad_request);
  }
  if (typeof address !== 'string') return problem(400, 'bad_request', WALLET_MESSAGES.bad_request);
  address = address.trim();
  if (!isAddress(address as string)) return problem(400, 'bad_address', WALLET_MESSAGES.bad_address);
  const wallet = address as string;

  const { db, settings } = deps;
  const at = deps.now();
  const started = Date.now();
  const sample = deps.sampleWallet !== null && wallet === deps.sampleWallet;
  const visitor = visitorOf(request);
  const headers: Record<string, string> = visitor.isNew ? { 'set-cookie': visitorCookie(visitor.id, at) } : {};
  const send = (body: unknown, status = 200) => json(body, status, headers);
  const refuse = (code: Refusal) =>
    send({ error: code, message: code === 'key_ended' ? REFUSAL_MESSAGE.key_ended.replace(/ This is the last check.*$/, '') : REFUSAL_MESSAGE[code] }, statusOf(code));

  if (settings.keyEnded) return refuse('key_ended');
  if (!settings.checksOn) return refuse('checks_off');

  const visitorKey: CapKey = `wallet:visitor:${visitor.id}`;
  if (!sample && !(await claim(db, visitorKey, settings.capWalletsPerVisitorPerDay, at))) return refuse('visitor_wallets');
  const giveClaimBack = async () => {
    if (!sample) await giveBack(db, visitorKey, at);
  };

  const budget = deps.budgetMs ?? WALLET_BUDGET_MS;
  const cg = withDeadline(deps.cg(), started + budget + WALLET_IN_FLIGHT_MS);
  const balances = await cg.walletBalances(wallet);
  if (balances.status !== 'ok' || !balances.data) {
    await giveClaimBack();
    if (balances.status === 'refused' && balances.refusal) return refuse(balances.refusal);
    if (balances.status === 'rate_limited') return refuse('per_minute');
    if (balances.status === 'not_found' || balances.status === 'missing') return send({ error: 'not_found', message: WALLET_MESSAGES.not_found }, 404);
    return send({ error: 'unreachable', message: WALLET_MESSAGES.unreachable }, 503);
  }
  // Holdings read within CACHE_WALLET_MINUTES: this finishes an earlier check, so it isn't another one.
  if (balances.freshness === 'cached') await giveClaimBack();

  const picked = pickHoldings(balances.data);
  const result = await checkHoldings(picked, { db, settings, cg, at, started, budgetMs: budget });
  const view: WalletView = { sample, readAt: (balances.fetchedAt ?? at).toISOString(), ...result };
  // Counts only: never the address, the tokens or the values.
  console.log(JSON.stringify({ route: 'wallet', tokens: view.rows.length, checked: view.rows.filter((r) => r.state === 'checked').length, ms: Date.now() - started }));
  return send(view);
}

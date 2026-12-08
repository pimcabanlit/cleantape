// The settings in docs/data-dictionary.md ("Settings"), read from the environment. Secrets are not read
// here: the key is read only by server/coingecko.ts, the database URL only by server/db/client.ts.

export interface Settings {
  checksOn: boolean;
  tapeOn: boolean;
  keyEnded: boolean;
  callsPerMinuteMax: number;
  callsPerMonthStop: number;
  capChecksPerVisitorPerDay: number;
  capChecksPerDay: number;
  capWalletsPerVisitorPerDay: number;
  capTapeCallsPerDay: number;
  tapeSize: number;
}

export const DEFAULTS: Settings = {
  checksOn: true,
  tapeOn: true,
  keyEnded: false,
  callsPerMinuteMax: 250,
  callsPerMonthStop: 150_000,
  capChecksPerVisitorPerDay: 15,
  capChecksPerDay: 400,
  capWalletsPerVisitorPerDay: 3,
  capTapeCallsPerDay: 400,
  tapeSize: 20,
};

type Env = Record<string, string | undefined>;

/** `true` or `false`, any case; anything else keeps the default. */
function flag(env: Env, name: string, fallback: boolean): boolean {
  const value = env[name]?.trim().toLowerCase();
  if (value === 'true') return true;
  if (value === 'false') return false;
  return fallback;
}

/** A whole number from 0 up; anything else keeps the default. 0 turns that allowance off. */
function count(env: Env, name: string, fallback: number): number {
  const value = env[name]?.trim();
  if (!value || !/^\d{1,9}$/.test(value)) return fallback;
  return Number(value);
}

export function readSettings(env: Env = process.env): Settings {
  return {
    checksOn: flag(env, 'CHECKS_ON', DEFAULTS.checksOn),
    tapeOn: flag(env, 'TAPE_ON', DEFAULTS.tapeOn),
    keyEnded: flag(env, 'KEY_ENDED', DEFAULTS.keyEnded),
    callsPerMinuteMax: count(env, 'CG_CALLS_PER_MINUTE_MAX', DEFAULTS.callsPerMinuteMax),
    callsPerMonthStop: count(env, 'CG_CALLS_PER_MONTH_STOP', DEFAULTS.callsPerMonthStop),
    capChecksPerVisitorPerDay: count(env, 'CAP_CHECKS_PER_VISITOR_PER_DAY', DEFAULTS.capChecksPerVisitorPerDay),
    capChecksPerDay: count(env, 'CAP_CHECKS_PER_DAY', DEFAULTS.capChecksPerDay),
    capWalletsPerVisitorPerDay: count(env, 'CAP_WALLETS_PER_VISITOR_PER_DAY', DEFAULTS.capWalletsPerVisitorPerDay),
    capTapeCallsPerDay: count(env, 'CAP_TAPE_CALLS_PER_DAY', DEFAULTS.capTapeCallsPerDay),
    tapeSize: count(env, 'TAPE_SIZE', DEFAULTS.tapeSize),
  };
}

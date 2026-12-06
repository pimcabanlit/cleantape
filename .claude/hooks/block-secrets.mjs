#!/usr/bin/env node
// PreToolUse hook for Write, Edit and MultiEdit: refuses content that looks like a Coingecko API key
// or a Solana secret key, so a key can't be written into the repo by mistake. A leaked key takes the
// entry out of the running (CLAUDE.md, Guardrails). Exit code 2 blocks the tool call and shows the
// message to Claude. Anything else (bad input, no content) is allowed, so the hook never blocks work
// it can't read.
//
// Self-test: node .claude/hooks/block-secrets.mjs --self-test

const PATTERNS = [
  { name: "a Coingecko API key (CG-...)", re: /\bCG-[A-Za-z0-9]{20,}\b/ },
  {
    name: "a Solana secret key (a JSON array of 64 bytes)",
    re: /\[\s*(?:\d{1,3}\s*,\s*){63}\d{1,3}\s*\]/,
  },
  {
    name: "a base58 Solana secret key (87 or 88 characters)",
    re: /(?<![1-9A-HJ-NP-Za-km-z])[1-9A-HJ-NP-Za-km-z]{87,88}(?![1-9A-HJ-NP-Za-km-z])/,
  },
  {
    name: "an API key value assigned in a file",
    re: /\bCOINGECKO(?:_PRO)?_API_KEY\s*[:=]\s*["']?[A-Za-z0-9-]{12,}/,
  },
];

function texts(input) {
  const out = [];
  if (!input || typeof input !== "object") return out;
  for (const key of ["content", "new_string"]) {
    if (typeof input[key] === "string") out.push(input[key]);
  }
  if (Array.isArray(input.edits)) {
    for (const e of input.edits) if (e && typeof e.new_string === "string") out.push(e.new_string);
  }
  return out;
}

export function findSecret(toolInput) {
  for (const text of texts(toolInput)) {
    for (const p of PATTERNS) if (p.re.test(text)) return p.name;
  }
  return null;
}

function selfTest() {
  const fakeKey = "CG-" + "a1B2c3D4e5F6g7H8i9J0k1L2";
  const bytes = "[" + Array.from({ length: 64 }, (_, i) => i).join(",") + "]";
  const cases = [
    [{ content: `const k = "${fakeKey}"` }, true],
    [{ new_string: bytes }, true],
    [{ edits: [{ new_string: `COINGECKO_API_KEY=${"x".repeat(20)}` }] }, true],
    [{ content: "COINGECKO_API_KEY=\nSOLANA_RPC_URL=\n" }, false],
    [{ content: "So11111111111111111111111111111111111111112 is wrapped SOL" }, false],
    [{ content: "Normal code with no secrets." }, false],
  ];
  let failed = 0;
  for (const [input, shouldBlock] of cases) {
    const blocked = findSecret(input) !== null;
    if (blocked !== shouldBlock) {
      failed++;
      console.error("FAIL", JSON.stringify(input).slice(0, 80), "expected", shouldBlock);
    }
  }
  console.log(failed ? `${failed} failed` : `all ${cases.length} cases pass`);
  process.exit(failed ? 1 : 0);
}

if (process.argv.includes("--self-test")) {
  selfTest();
} else {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (c) => (raw += c));
  process.stdin.on("end", () => {
    let event;
    try {
      event = JSON.parse(raw);
    } catch {
      process.exit(0); // Unreadable input: allow rather than block work the hook can't parse.
    }
    const hit = findSecret(event?.tool_input);
    if (hit) {
      console.error(
        `Blocked: this write contains what looks like ${hit}. Keys live only in a git-ignored .env ` +
          "and the host's server-side environment variables (CLAUDE.md, Guardrails). " +
          "Use an empty placeholder or process.env instead.",
      );
      process.exit(2);
    }
    process.exit(0);
  });
}

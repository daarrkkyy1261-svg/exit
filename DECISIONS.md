# Decisions

Each entry: what was chosen, what it cost, what was rejected.

## Product

**A verdict for a size, not a score.** Exit asks for the dollars you hold and answers for
that number. A 0-100 "liquidity score" would be easier to build and impossible to check.
Rejected: a single score with hidden weights.

**Three bands, plain words.** Exitable / Thin / Trap, each with the rule written on `/how`
and the numbers that triggered it on the page. Rejected: a heat map, a letter grade, a
"risk" label - all of them hide the rule.

**Liquidity only.** Exit does not look at holders, socials, or price history for the
verdict. That keeps every claim checkable against one endpoint. Rejected: a composite
"safety score" mixing in unverifiable signals.

**No wallet connection.** You paste a public address and a dollar amount. Nothing is
stored, nothing is signed. A judge can test it in one step, and a stranger can use it
without connecting anything. Rejected: "connect wallet to read your bags" - it would gate
the demo behind a wallet, and reading balances is a much bigger permission than this
product needs.

## Model

**Depth summed across pools, constant-product capacity per pool.** The formula is written
in the README and on `/how`, so anyone can re-derive a number. Exact tick-level math would
be better and needs data the free tier does not serve. The approximation's direction of
error is written down in [LIMITS.md](LIMITS.md).

**Capacity at 2% and 5%.** Two points make the shape of the exit visible (what a small
sale costs vs what a real exit costs) without a slider that hides the trade-off.

**Bands are multiples of your size** (10x and 1x), not absolute dollars. $9,000 of
capacity is excellent for a $500 position and fatal for a $50,000 one. This is the reason
the position size is a required input rather than an optional one.

## Data and engineering

**Free-tier endpoints only.** Token info, pools page 1 and pool OHLCV. Everything on the
page works on a Demo key with no card. Rejected: designing around `top_holders` and
`trades` and asking a judge to trust screenshots - Analyst access is not something a judge
will have.

**Typed errors, never a blank page.** `rate_limited`, `plan`, `not_found`, `upstream`,
`timeout` each get their own message. A silent empty state would look like "no liquidity",
which is a different and much worse claim.

**Server-side key, 60 second cache.** The key never reaches the browser. The cache keeps a
shared link inside 100 calls a minute. Rejected: calling Coingecko from the client - that
would ship the key to every visitor.

**Real captured fixtures in the repo.** `fixtures/raw/` holds ten real responses so the
test suite runs offline and a judge can see the tests pass without a key. Rejected:
mocked-by-hand fixtures, which would only test the mock.

**In-process cache, no database.** One process, one cache. If this needed to scale, the
cache would move to Redis and the snapshot to Postgres; at this size it would be
infrastructure with no reader.

## Scope

**One question, answered well.** No portfolio, no alerts, no charts beyond a 48 hour
sparkline, no accounts. The 3 minute demo has to show one thing working completely.

# Exit

**Can you actually get out of this token?**

Paste a Solana token address and the size of your position. Exit reads live liquidity from every pool Coingecko tracks for that token and tells you what selling would really cost: the price move your own size would cause, and whether the exit exists at all.

![Exit verdict page](docs/screenshot-token.png)

## Screens

A Trap, from the real page: BONK at a $250,000 position. Twenty pools, $709K of liquidity, and
selling would still move the price 65.59%, because the capacity at a 5% move is $9,216.

![Trap verdict](docs/screenshot-trap.png)

The same product on a healthy market: JUP at $5,000, 0.652% price move, Thin, with the rule and
the multiple that produced the verdict stated on the card.

![Thin verdict](docs/screenshot-thin.png)

The method page, including the worked example a non-crypto reader can follow.

![How it works](docs/screenshot-how.png)

---

## Run it in 30 seconds

```bash
git clone <this repo> exit && cd exit
npm install
cp .env.example .env.local        # then paste a Coingecko Demo key into CG_API_KEY
npm run dev                       # http://localhost:3000
```

Get a free Demo key (no card, 10,000 calls a month) at
<https://www.coingecko.com/en/developers/dashboard>. The key is read on the server only
(`process.env.CG_API_KEY`) and is never sent to the browser or bundled.

Run the tests:

```bash
npm test
```

Drive the real UI in a headless browser (needs the app running, then in a second terminal):

```bash
npm start          # terminal 1
npm run smoke      # terminal 2 - form submit, re-run for a new size, API shape, bad-address rejection
```

Production build:

```bash
npm run build && npm start
```

**What success looks like.** The app opens on the checker. Type
`DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` (BONK), leave the size at 1000, press
Enter. Within a second you should land on a verdict page reading "Selling $1,000 of Bonk would
move the price about 0.56%", with six stats, a pools table and a provenance line at the bottom
carrying the Coingecko endpoints and the read time. Change the size to 250000 and press
"Re-run for this size": the verdict turns to Trap and the headline says 65.65%.

If instead you see "No Coingecko API key is configured", the key did not reach
`.env.local`. If you see "Coingecko is rate-limiting us", wait a minute; the free plan allows
100 calls a minute and each page view costs three.

## What it answers

A token can show a $50M market cap and still have $4,000 of real depth, so the person
holding it learns what it is worth only while selling it. Exit answers the question the
market cap cannot:

> If I wanted out at this size, how much would I actually get?

For any Solana token it shows:

- **A verdict** - Exitable, Thin, or Trap, computed against *your* position size, not a
  generic threshold.
- **The price move your size would cause**, using the depth in every pool that holds the
  token.
- **Capacity at 2% and 5%** - the dollars you could sell before the price falls by that
  much.
- **Liquidity concentration**, price disagreement between pools, 24h turnover and market
  age, as plain sentences under "Why this verdict".
- **Every pool it counted**, with liquidity, volume, share and price, plus the pools it
  left out and why.
- **A 48 hour price series** from the deepest pool.
- **The endpoint and timestamp behind every number.**

Try `BONK`, `JUP`, `RAY`, `WIF`, `PYTH` or `SOL` from the buttons on the home page, then
change the position size and watch the verdict move.

## How the verdict is computed

Depth for a pool is `reserve_in_usd / 2` (one side of the pool). In a constant-product
pool holding X tokens and Y quote, the price is `Y/X`; selling `s` tokens moves it to
`p * (X/(X+s))^2`. Inverting that gives the dollars you can sell before the price falls by
a given amount:

```
capacity = depth * (1 / sqrt(1 - impact) - 1)
```

Depth is summed across the pools that count, so a token spread over twenty small pools is
not punished for being spread out. Pools under $500 of liquidity, or with no usable price
for the token, are excluded and reported separately.

| Verdict | Rule |
| --- | --- |
| Exitable | capacity at 5% is at least 10x your size |
| Thin | capacity at 5% is between 1x and 10x your size |
| Trap | capacity at 5% is below your size, or no pool holds $1,000 of liquidity |

The full derivation and the model's blind spots are on `/how` in the app and in
[LIMITS.md](LIMITS.md). Choices and rejected alternatives are in [DECISIONS.md](DECISIONS.md).

## Data

All data comes from the **Coingecko Onchain API** (`/api/v3/onchain`, network `solana`):

| Endpoint | Used for | Plan |
| --- | --- | --- |
| `/networks/solana/tokens/{address}/info` | name, symbol, logo, decimals | Demo |
| `/networks/solana/tokens/{address}/pools?page=1` | every pool, with `reserve_in_usd`, `volume_usd.h24`, base/quote prices | Demo |
| `/networks/solana/pools/{pool}/ohlcv/hour` | the 48 hour price series | Demo |

Holder counts (`top_holders`), individual `trades` and the pool `megafilter` sit on
Coingecko's Analyst tier, so this build deliberately does not depend on them: every page
works on the free plan. Responses are cached for 60 seconds in-process so a link that gets
shared around does not burn the API budget, and failures are typed
(`rate_limited`, `plan`, `not_found`, `upstream`, `timeout`) so the UI says what actually
happened instead of going blank.

The public JSON view of the same model:

```
GET /api/exit?address=<mint>&size=1000
```

```json
{
  "model": { "band": "THIN", "capacity5pctUsd": 9197.75, "impactForPosition": 0.0056, "...": "..." },
  "provenance": { "source": "Coingecko Onchain API", "network": "solana", "readAt": "2026-12-10T21:30:11.000Z" }
}
```

## Tests

`npm test` runs 36 unit tests, including:

- the capacity formula checked against a simulated constant-product pool: sell the computed
  capacity, then assert the price really moved by the stated impact;
- band boundaries at exactly 10x and 1x;
- edge cases: no pools, dust pools, the token as the quote side, liquidity split across
  pools, single-pool concentration, pools disagreeing on price, a market hours old;
- a pass over ten real captured token snapshots in `fixtures/raw/` (SOL, USDC, JUP, RAY,
  ORCA, WIF, BONK, JTO, PYTH, RENDER), asserting every counted pool actually contains the
  token.

`npx tsx scripts/verdicts.ts` prints the verdict table for those fixtures without touching
the network.

## Layout

```
app/            pages (home, /t/[address], /how) and /api/exit
components/     verdict badge, capacity bar, pool table, sparkline, forms
lib/coingecko.ts  server adapter, typed errors, endpoint mapping
lib/exit.ts       the model: depth, capacity, impact, verdict, reasons
lib/cache.ts      in-process TTL cache in front of the API budget
test/           vitest suite
fixtures/raw/   real captured API responses used by the tests
scripts/        capture + offline verdict table
```

## Built for

Superteam Earn **Long Tail** hackathon, Consumer Apps track, using the Coingecko API on
Solana. Not investment advice.

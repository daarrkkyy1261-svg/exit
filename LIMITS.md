# What Exit does not know

Written down because a number you cannot check is worse than no number.

## The model

- **Not every pool is constant product.** Meteora DLMM and concentrated-liquidity pools
  (raydium-clmm, orca whirlpools) hold more depth near the current price and less further
  away. Treating them as constant product **understates** how much a deep concentrated pool
  absorbs at small sizes, and can **overstate** a pool whose liquidity sits far from the
  price. This is the biggest single approximation in the app.
- **`reserve_in_usd / 2` as depth** assumes a roughly balanced pool. Heavily imbalanced
  pools have less usable depth on one side than this suggests.
- **Depth is summed across pools.** In reality one sale can route through several pools at
  once, which is usually better than the sum of independent pools, and a sale in one pool
  can move the price that the others quote against. Summing is a reasonable, checkable
  middle.
- **No fees, no priority costs, no slippage from your own routing.** The number is the price
  move, not the all-in cost of the trade.
- **No future liquidity.** Depth that arrives or leaves while you are selling is invisible
  here.
- **One page of pools.** The app reads the first page of pools for a token, which the free
  Demo plan caps at 20; a token with more is measured on its first 20 by Coingecko's ordering.
  With an Analyst key more pages exist and the app still reads one, deliberately, so the same
  token shows the same number on a free key and on a paid one.
- **No holder data in the verdict.** `top_holders` and `trades` are Analyst-tier. The app is
  built to run on a free key, so the verdict never depends on them, and a token can pass the
  depth test and still be one wallet away from a dump. That gap is named here rather than
  hidden.

## The data

- **Coingecko, not the chain.** If Coingecko has not indexed a pool, Exit does not see it.
  A brand new pool can be missing for a while.
- **60 second cache.** Two reads inside a minute return the same snapshot; the timestamp on
  the page is the read time, not the current time.
- **Price is the deepest pool's price.** Where pools disagree by more than 20% the page says
  so, but the headline price is still one pool's.
- **Rate limits are real.** The Demo plan allows 100 calls a minute and 10,000 a month. The
  page degrades to a typed error rather than a wrong number, and the cache exists to keep it
  that way.

## What it deliberately is not

- Not a trading terminal, not a wallet, not a price prediction.
- Not financial advice, and not a claim that a "Trap" token will go down. It says the exit
  is expensive at your size, which is a fact about liquidity, not about the token's future.
- No accounts, no tracking, no wallet connection. You paste a public address; nothing about
  you is stored.

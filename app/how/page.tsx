import Link from "next/link";

export const metadata = { title: "How Exit computes a verdict" };

export default function HowPage() {
  return (
    <main id="main">
      <h1 style={{ fontSize: 34 }}>How the verdict is computed</h1>
      <p className="lede">
        Three numbers decide everything: how much depth sits behind the token, how much of it your size would eat, and
        how the pools disagree. Nothing here is estimated from market cap.
      </p>

      <div className="section card">
        <h3>1. Depth</h3>
        <p>
          For every pool Coingecko returns for the token, we take <span className="mono">reserve_in_usd</span>, the
          value of both sides of the pool together. Half of that is the depth on the side you would be selling into.
          Pools under $500 of liquidity, or with no usable price for the token, are left out and counted separately on
          the page.
        </p>
      </div>

      <div className="section card">
        <h3>2. What your size would do</h3>
        <p>
          In a constant-product pool holding X tokens and Y quote, price is Y/X. Selling s tokens moves the price to
          p*(X/(X+s))². Inverting that gives the dollars you can sell before the price falls by a given amount:
        </p>
        <p className="mono" style={{ color: "var(--ink)", fontSize: 15 }}>
          capacity = depth * (1 / sqrt(1 - impact) - 1)
        </p>
        <p>
          We show capacity at a 2% and a 5% move, and the price move your own position would cause. Depth is summed
          across the pools that count, so a token with twenty small pools is not punished for being spread out.
        </p>
      </div>

      <div className="section card">
        <h3>3. The verdict</h3>
        <ul className="reasons">
          <li>
            <strong style={{ color: "#4ade80" }}>Exitable</strong> - the 5% capacity is at least 10x your size.
          </li>
          <li>
            <strong style={{ color: "#f0b429" }}>Thin</strong> - the 5% capacity is between 1x and 10x your size.
          </li>
          <li>
            <strong style={{ color: "#ff6b6b" }}>Trap</strong> - the 5% capacity is smaller than your size, or no pool
            holds $1,000 of liquidity at all.
          </li>
        </ul>
        <p style={{ marginTop: 14 }}>
          The reasons list adds what the numbers alone do not say: one pool holding almost everything, pools that
          disagree on price by more than 20%, a market younger than two days, or almost no trading in the last 24 hours.
        </p>
      </div>

      <div className="section card">
        <h3>Worked example, with the real numbers from a live page</h3>
        <p>
          Take a token whose pools add up to $708,000 of liquidity, which means about $354,000 of
          depth on the side you would be selling into. The capacity formula gives:
        </p>
        <p className="mono" style={{ color: "var(--ink)", fontSize: 14, lineHeight: 1.9 }}>
          354,000 * (1 / sqrt(1 - 0.05) - 1) = about $9,200 at a 5% move
          <br />
          354,000 * (1 / sqrt(1 - 0.02) - 1) = about $3,600 at a 2% move
        </p>
        <p>
          A $1,000 position is a ninth of that capacity, so it moves the price about 0.56% and the
          verdict is Thin. A $250,000 position is twenty-seven times the capacity, so it would move
          the price about 66% and the verdict is Trap. Same token, same day, same pools: the size is
          the variable that decides it.
        </p>
      </div>

      <div className="section card">
        <h3>What this model does not know</h3>
        <p>
          Not every Solana pool is constant product. Meteora DLMM and concentrated-liquidity pools hold more depth near
          the current price and less further away, so this model understates how much a deep pool can absorb and can
          overstate a pool whose liquidity sits far from the price. It also does not see your own order's routing, fees,
          or priority costs, and it cannot see liquidity that arrives or leaves while you are selling. Read the verdict
          as the shape of the exit, not a quote.
        </p>
        <p>
          Holder counts and individual trades are on Coingecko&apos;s Analyst tier, so this build does not use them. It
          sticks to endpoints the free tier serves, which is why every page works without a paid plan behind it.
        </p>
      </div>

      <p style={{ marginTop: 32 }}>
        <Link href="/">Back to the checker</Link>
      </p>
    </main>
  );
}

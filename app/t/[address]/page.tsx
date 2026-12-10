import type { Metadata } from "next";
import Link from "next/link";
import { cached } from "../../../lib/cache";
import { fetchPoolOhlcv, fetchSnapshot } from "../../../lib/coingecko";
import { buildExitModel } from "../../../lib/exit";
import { isSolanaAddress, parseSize } from "../../../lib/examples";
import { ago, compactUsd, pct, price, readAt, shortAddress, usd } from "../../../lib/format";
import { BAND_RULE, BAND_SENTENCE, VerdictBadge } from "../../../components/VerdictBadge";
import { CapacityBar } from "../../../components/CapacityBar";
import { PoolTable } from "../../../components/PoolTable";
import { Sparkline } from "../../../components/Sparkline";
import { SizeForm } from "../../../components/SizeForm";
import { ErrorCard } from "../../../components/ErrorCard";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ address: string }>;
  searchParams: Promise<{ size?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  return { title: `Exit check for ${shortAddress(decodeURIComponent(address), 5)}` };
}

export default async function TokenPage({ params, searchParams }: Props) {
  const { address: raw } = await params;
  const { size: rawSize } = await searchParams;
  const address = decodeURIComponent(raw).trim();
  const size = parseSize(rawSize);

  if (!isSolanaAddress(address)) {
    return (
      <main id="main">
        <h1 style={{ fontSize: 30 }}>That is not a Solana token address</h1>
        <p className="lede">Solana token addresses are 32 to 44 characters of base58. Paste one and try again.</p>
        <ErrorCard title="What we got" detail={address.slice(0, 120) || "(nothing)"} />
        <p style={{ marginTop: 24 }}>
          <Link href="/">Back to the checker</Link>
        </p>
      </main>
    );
  }

  const result = await cached(`snapshot:${address}`, 60_000, () => fetchSnapshot(address));

  if (result.kind === "unavailable") {
    return (
      <main id="main">
        <h1 style={{ fontSize: 30 }}>Coingecko could not answer for this token</h1>
        <ErrorCard title={result.reason.replace("_", " ")} detail={result.message} />
        <p style={{ marginTop: 24 }}>
          <Link href="/">Try another token</Link>
        </p>
      </main>
    );
  }

  const { snapshot } = result;
  const model = buildExitModel(address, snapshot.pools, { positionUsd: size });
  const topPool = model.pools[0]?.pool;
  const ohlcv = topPool
    ? await cached(`ohlcv:${topPool.address}`, 120_000, () => fetchPoolOhlcv(topPool.address))
    : null;
  const points = ohlcv && ohlcv.kind === "ok" ? ohlcv.value : [];

  const multiple = model.capacity5pctUsd / size;
  const multipleText = model.capacity5pctUsd <= 0 ? "0x" : multiple < 0.1 ? "<0.1x" : `${multiple.toFixed(1)}x`;

  const impactText = model.poolCount === 0 ? "would not fill at all" : `would move the price about ${pct(model.impactForPosition, model.impactForPosition < 0.01 ? 3 : 2)}`;

  return (
    <main id="main">
      <div className="verdict-head">
        <div className="tokenline">
          {snapshot.info.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={snapshot.info.imageUrl} alt="" width={44} height={44} />
          ) : (
            <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#171a1e" }} />
          )}
          <div>
            <div className="tokname">
              {snapshot.info.name} <span style={{ color: "var(--ink-faint)" }}>{snapshot.info.symbol}</span>
            </div>
            <div className="toksub">
              {shortAddress(address, 6)} · {price(model.priceUsd)}
              {snapshot.info.priceUsd ? " · Coingecko price" : ""}
            </div>
          </div>
        </div>
        <VerdictBadge band={model.band} />
      </div>

      <div className="bigline">
        Selling <em>{usd(size)}</em> of {snapshot.info.symbol} {model.poolCount === 0 ? <em>would not fill at all</em> : <>would move the price about <em>{pct(model.impactForPosition, model.impactForPosition < 0.01 ? 3 : 2)}</em></>}.
      </div>
      <p className="lede" style={{ fontSize: 16.5 }}>{BAND_SENTENCE[model.band]}</p>

      <div style={{ marginTop: 26 }}>
        <CapacityBar size={size} capacity={model.capacity5pctUsd} band={model.band} />
      </div>

      <SizeForm address={address} size={size} />

      <div className="grid six">
        <div className="stat">
          <div className="k">Liquidity</div>
          <div className="v">{compactUsd(model.liquidityUsd)}</div>
          <div className="s">across {model.poolCount} pools</div>
        </div>
        <div className="stat">
          <div className="k">Capacity at 5%</div>
          <div className="v">{compactUsd(model.capacity5pctUsd)}</div>
          <div className="s">sellable before a 5% move</div>
        </div>
        <div className="stat">
          <div className="k">Capacity at 2%</div>
          <div className="v">{compactUsd(model.capacity2pctUsd)}</div>
          <div className="s">sellable before a 2% move</div>
        </div>
        <div className="stat">
          <div className="k">24h volume</div>
          <div className="v">{compactUsd(model.volume24hUsd)}</div>
          <div className="s">{model.turnover === null ? "no liquidity" : `${model.turnover.toFixed(2)}x liquidity`}</div>
        </div>
        <div className="stat">
          <div className="k">Top pool share</div>
          <div className="v">{model.topPoolShare === null ? "-" : pct(model.topPoolShare, 1)}</div>
          <div className="s">of counted liquidity</div>
        </div>
        <div className="stat">
          <div className="k">Oldest pool</div>
          <div className="v">{model.oldestPoolDays === null ? "-" : `${Math.round(model.oldestPoolDays)}d`}</div>
          <div className="s">market age</div>
        </div>
      </div>

      <div className="section split">
        <div className="card">
          <h3>Why this verdict</h3>
          <div className="ruleline">
            Capacity at a 5% move is{" "}
            <strong>{multipleText}</strong> your position. <span style={{ color: "var(--ink-faint)" }}>{BAND_RULE[model.band]}</span>
          </div>
          <ul className="reasons">
            {model.reasons.length === 0 ? <li>Nothing in the data stands out. The depth is there for a size like yours.</li> : null}
            {model.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
            {model.excludedPools > 0 ? (
              <li>{model.excludedPools} pool{model.excludedPools === 1 ? "" : "s"} left out of the count: under $500 of liquidity or no usable price.</li>
            ) : null}
          </ul>
        </div>
        <div className="card">
          <h3>Price, last {points.length || 48} hours</h3>
          <Sparkline points={points} color={model.band === "TRAP" ? "#ff6b6b" : model.band === "THIN" ? "#f0b429" : "#4ade80"} />
          {topPool ? <p className="hint" style={{ marginTop: 14 }}>Hourly closes from {topPool.name}, the deepest pool.</p> : null}
        </div>
      </div>

      <div className="section card">
        <h3>Pools counted</h3>
        <PoolTable pools={model.pools} />
      </div>

      <div className="provenance">
        <div>
          Read from the Coingecko Onchain API at {readAt(snapshot.capturedAt)} ({ago(snapshot.capturedAt)}).
        </div>
        <div>
          /onchain/networks/solana/tokens/{shortAddress(address, 8)}/info · /pools?page=1
          {topPool ? ` · /pools/${shortAddress(topPool.address, 8)}/ohlcv/hour` : ""}
        </div>
        <div>
          Position size {usd(size)}. Capacity uses constant-product depth per pool.{" "}
          <Link href="/how">How the numbers are computed</Link>.
        </div>
      </div>
    </main>
  );
}

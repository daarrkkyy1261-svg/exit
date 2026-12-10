import type { Pool } from "./types";

export const MIN_POOL_RESERVE_USD = 500;
export const MIN_MARKET_RESERVE_USD = 1_000;

export type Band = "EXITABLE" | "THIN" | "TRAP";

export type PoolContribution = {
  pool: Pool;
  depthUsd: number;
  capacityUsd: number;
  shareOfLiquidity: number;
  priceUsd: number;
};

export type ExitModel = {
  tokenAddress: string;
  priceUsd: number | null;
  liquidityUsd: number;
  depthUsd: number;
  capacity2pctUsd: number;
  capacity5pctUsd: number;
  impactForPosition: number;
  volume24hUsd: number;
  turnover: number | null;
  poolCount: number;
  topPoolShare: number | null;
  oldestPoolDays: number | null;
  priceSpread: number | null;
  pools: PoolContribution[];
  excludedPools: number;
  band: Band;
  reasons: string[];
};

/**
 * USD you can sell before the price falls by `impact`, for a constant-product pool.
 *
 * In a pool holding X tokens and Y quote, price p = Y/X. Selling s tokens moves the
 * price to p * (X/(X+s))^2, so a price drop of `impact` needs s = X*(1/sqrt(1-impact) - 1).
 * With depthUsd = Y (one side of the pool), the dollars you can sell are
 * Y * (1/sqrt(1-impact) - 1).
 *
 * Real Solana pools are not all constant product (Meteora DLMM and concentrated
 * ranges hold more depth near the current price), so this understates deep pools and
 * can overstate pools whose liquidity is spread far from the price. See LIMITS.md.
 */
export function capacityForDepth(depthUsd: number, impact: number): number {
  if (!Number.isFinite(depthUsd) || depthUsd <= 0) return 0;
  if (!(impact > 0 && impact < 1)) return 0;
  return depthUsd * (1 / Math.sqrt(1 - impact) - 1);
}

/**
 * The price drop caused by selling `sizeUsd` into a constant-product pool of `depthUsd`
 * on one side. Inverse of capacityForDepth: impact = 1 - (1 / (1 + size/depth))^2.
 */
export function impactForSize(depthUsd: number, sizeUsd: number): number {
  if (!Number.isFinite(depthUsd) || depthUsd <= 0) return 1;
  if (!Number.isFinite(sizeUsd) || sizeUsd <= 0) return 0;
  const ratio = sizeUsd / depthUsd;
  return 1 - 1 / (1 + ratio) ** 2;
}

export function bandFor(capacity5pctUsd: number, positionUsd: number): Band {
  if (!(positionUsd > 0)) return "TRAP";
  const ratio = capacity5pctUsd / positionUsd;
  if (ratio >= 10) return "EXITABLE";
  if (ratio >= 1) return "THIN";
  return "TRAP";
}

function sideOf(pool: Pool, tokenAddress: string): "base" | "quote" | null {
  if (pool.baseTokenAddress === tokenAddress) return "base";
  if (pool.quoteTokenAddress === tokenAddress) return "quote";
  return null;
}

export function tokenPriceInPool(pool: Pool, tokenAddress: string): number | null {
  const side = sideOf(pool, tokenAddress);
  if (!side) return null;
  const price = side === "base" ? pool.baseTokenPriceUsd : pool.quoteTokenPriceUsd;
  return Number.isFinite(price) && price > 0 ? price : null;
}

export function buildExitModel(
  tokenAddress: string,
  pools: Pool[],
  options: { positionUsd: number; now?: Date } = { positionUsd: 1000 },
): ExitModel {
  const now = options.now ?? new Date();
  const counted: PoolContribution[] = [];
  let excludedPools = 0;

  for (const pool of pools) {
    const price = tokenPriceInPool(pool, tokenAddress);
    const reserve = pool.reserveInUsd;
    if (!price || !Number.isFinite(reserve) || reserve < MIN_POOL_RESERVE_USD) {
      excludedPools += 1;
      continue;
    }
    counted.push({ pool, depthUsd: reserve / 2, capacityUsd: 0, shareOfLiquidity: 0, priceUsd: price });
  }

  counted.sort((a, b) => b.depthUsd - a.depthUsd);

  const liquidityUsd = counted.reduce((s, c) => s + c.pool.reserveInUsd, 0);
  const depthUsd = counted.reduce((s, c) => s + c.depthUsd, 0);

  for (const c of counted) {
    c.shareOfLiquidity = liquidityUsd > 0 ? c.pool.reserveInUsd / liquidityUsd : 0;
    c.capacityUsd = capacityForDepth(c.depthUsd, 0.05);
  }

  const volume24hUsd = counted.reduce((s, c) => s + (Number.isFinite(c.pool.volume24hUsd) ? c.pool.volume24hUsd : 0), 0);
  const capacity2 = capacityForDepth(depthUsd, 0.02);
  const capacity5 = capacityForDepth(depthUsd, 0.05);

  const prices = counted.map((c) => c.priceUsd);
  const priceSpread = prices.length > 1 ? Math.max(...prices) / Math.min(...prices) : null;

  const ages = counted
    .map((c) => (c.pool.createdAt ? (now.getTime() - new Date(c.pool.createdAt).getTime()) / 86_400_000 : null))
    .filter((d): d is number => d !== null && Number.isFinite(d) && d >= 0);

  const hasRealMarket = counted.some((c) => c.pool.reserveInUsd >= MIN_MARKET_RESERVE_USD);
  const band: Band = hasRealMarket ? bandFor(capacity5, options.positionUsd) : "TRAP";

  const reasons: string[] = [];
  if (counted.length === 0) {
    reasons.push("No pool holds enough liquidity to sell into at all.");
  } else {
    if (!hasRealMarket) reasons.push("Every pool is tiny: none holds $1,000 of liquidity.");
    const biggest = counted[0];
    if (biggest && biggest.shareOfLiquidity > 0.9 && counted.length > 1) {
      reasons.push("Almost all the liquidity sits in one pool, so one withdrawal can strand you.");
    }
    if (priceSpread !== null && priceSpread > 1.2) {
      reasons.push("Pools disagree on the price by more than 20%, which usually means one of them is stale or thin.");
    }
    if (volume24hUsd > 0 && liquidityUsd > 0 && volume24hUsd / liquidityUsd < 0.01) {
      reasons.push("Almost nobody traded it in the last 24 hours.");
    }
    if (ages.length && Math.max(...ages) < 2) {
      reasons.push("The market is less than two days old, so depth has not been tested.");
    }
  }
  if (band === "TRAP" && counted.length > 0 && hasRealMarket) {
    reasons.unshift("Selling your size would move the price by more than 5%.");
  }
  if (band === "EXITABLE") reasons.unshift("There is enough depth to sell your size with little price movement.");

  return {
    tokenAddress,
    priceUsd: counted.length ? counted[0].priceUsd : null,
    liquidityUsd,
    depthUsd,
    capacity2pctUsd: capacity2,
    capacity5pctUsd: capacity5,
    impactForPosition: impactForSize(depthUsd, options.positionUsd),
    volume24hUsd,
    turnover: liquidityUsd > 0 ? volume24hUsd / liquidityUsd : null,
    poolCount: counted.length,
    topPoolShare: counted.length ? counted[0].shareOfLiquidity : null,
    oldestPoolDays: ages.length ? Math.max(...ages) : null,
    priceSpread,
    pools: counted,
    excludedPools,
    band,
    reasons,
  };
}

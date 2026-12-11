import type { OhlcvPoint, Pool, Result, TokenInfo, TokenSnapshot } from "./types";

const DEMO_BASE = "https://api.coingecko.com/api/v3";
const PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const TIMEOUT_MS = 8_000;

/**
 * Coingecko serves two hosts: the public one with `x-cg-demo-api-key`, and the Pro
 * one with `x-cg-pro-api-key` (Analyst plan and above). Which host and header to use
 * comes from the environment so a Demo key and an Analyst key are both supported
 * without a code change.
 */
export function apiConfig(): { base: string; header: string } {
  const base = process.env.CG_API_BASE ?? DEMO_BASE;
  const header = process.env.CG_API_HEADER ?? (base.includes("pro-api") ? "x-cg-pro-api-key" : "x-cg-demo-api-key");
  return { base, header };
}

type Raw = any;

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number.parseFloat(String(v));
  return Number.isFinite(n) ? n : fallback;
}

function stripNetwork(id: string): string {
  const idx = id.indexOf("_");
  return idx === -1 ? id : id.slice(idx + 1);
}

export function mapInfo(raw: Raw, fallbackAddress: string): TokenInfo {
  const a = raw?.data?.attributes ?? {};
  return {
    address: a.address ?? fallbackAddress,
    name: a.name ?? "Unknown token",
    symbol: a.symbol ?? "?",
    decimals: Number.isFinite(a.decimals) ? a.decimals : 0,
    imageUrl: a.image_url ?? a.image?.small,
    coingeckoCoinId: a.coingecko_coin_id ?? undefined,
    priceUsd: a.price_usd ? num(a.price_usd) : undefined,
    totalSupply: a.total_supply ?? undefined,
  };
}

export function mapPool(raw: Raw): Pool | null {
  const a = raw?.attributes;
  if (!a?.address) return null;
  const baseId = raw?.relationships?.base_token?.data?.id;
  const quoteId = raw?.relationships?.quote_token?.data?.id;
  if (!baseId || !quoteId) return null;
  return {
    id: raw.id,
    address: a.address,
    name: a.name ?? "Pool",
    dex: raw?.relationships?.dex?.data?.id ?? "unknown",
    baseTokenAddress: stripNetwork(baseId),
    quoteTokenAddress: stripNetwork(quoteId),
    baseTokenPriceUsd: num(a.base_token_price_usd),
    quoteTokenPriceUsd: num(a.quote_token_price_usd),
    reserveInUsd: num(a.reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    priceChange24h: Number.isFinite(num(a.price_change_percentage?.h24, Number.NaN))
      ? num(a.price_change_percentage?.h24, Number.NaN)
      : undefined,
    createdAt: a.pool_created_at ?? undefined,
  };
}

export function mapOhlcv(raw: Raw): OhlcvPoint[] {
  const list: number[][] = raw?.data?.attributes?.ohlcv_list ?? [];
  return list.map(([t, o, h, l, c, v]) => ({ t, open: o, high: h, low: l, close: c, volume: v }));
}

async function get(path: string, key: string | undefined): Promise<Result<Raw>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const { base, header } = apiConfig();
  try {
    const res = await fetch(`${base}${path}`, {
      headers: key ? { [header]: key, accept: "application/json" } : { accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (res.ok) return { kind: "ok", value: await res.json() };
    const body = await res.text().catch(() => "");
    if (res.status === 429) {
      return { kind: "unavailable", reason: "rate_limited", message: "Coingecko is rate-limiting us." };
    }
    if (res.status === 404) {
      return { kind: "unavailable", reason: "not_found", message: "Coingecko has no record of that token on Solana." };
    }
    if (res.status === 401 || res.status === 403) {
      const plan = /analyst|plan|subscriber/i.test(body);
      return {
        kind: "unavailable",
        reason: plan ? "plan" : "upstream",
        message: plan ? "That data needs a higher Coingecko plan." : "Coingecko refused the request.",
      };
    }
    return { kind: "unavailable", reason: "upstream", message: `Coingecko returned ${res.status}.` };
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return {
      kind: "unavailable",
      reason: aborted ? "timeout" : "upstream",
      message: aborted ? "Coingecko took too long to answer." : "Could not reach Coingecko.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export type SnapshotResult =
  | { kind: "ok"; snapshot: TokenSnapshot }
  | { kind: "unavailable"; reason: string; message: string };

export async function fetchSnapshot(address: string, key = process.env.CG_API_KEY): Promise<SnapshotResult> {
  if (!key) {
    return {
      kind: "unavailable",
      reason: "no_key",
      message: "No Coingecko API key is configured. Add CG_API_KEY to .env.local (a free Demo key from coingecko.com works).",
    };
  }

  const info = await get(`/onchain/networks/solana/tokens/${address}/info`, key);
  if (info.kind === "unavailable") return { kind: "unavailable", reason: info.reason, message: info.message };

  const pools = await get(`/onchain/networks/solana/tokens/${address}/pools?page=1`, key);
  const mappedPools = pools.kind === "ok" ? (pools.value?.data ?? []).map(mapPool).filter(Boolean) as Pool[] : [];

  return {
    kind: "ok",
    snapshot: {
      info: mapInfo(info.value, address),
      pools: mappedPools,
      capturedAt: new Date().toISOString(),
    },
  };
}

export async function fetchPoolOhlcv(poolAddress: string, key = process.env.CG_API_KEY): Promise<Result<OhlcvPoint[]>> {
  if (!key) {
    return { kind: "unavailable", reason: "no_key", message: "No Coingecko API key is configured." };
  }

  const res = await get(`/onchain/networks/solana/pools/${poolAddress}/ohlcv/hour?aggregate=1&limit=48`, key);
  if (res.kind === "unavailable") return res;
  return { kind: "ok", value: mapOhlcv(res.value) };
}

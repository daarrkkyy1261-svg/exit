export type TokenInfo = {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  imageUrl?: string;
  coingeckoCoinId?: string;
  priceUsd?: number;
  totalSupply?: string;
};

export type Pool = {
  id: string;
  address: string;
  name: string;
  dex: string;
  baseTokenAddress: string;
  quoteTokenAddress: string;
  baseTokenPriceUsd: number;
  quoteTokenPriceUsd: number;
  reserveInUsd: number;
  volume24hUsd: number;
  priceChange24h?: number;
  createdAt?: string;
};

export type OhlcvPoint = { t: number; open: number; high: number; low: number; close: number; volume: number };

export type TokenSnapshot = { info: TokenInfo; pools: Pool[]; capturedAt: string; ohlcv?: OhlcvPoint[] };

export type Unavailable = { kind: "unavailable"; reason: "rate_limited" | "plan" | "not_found" | "upstream" | "timeout" | "no_key"; message: string };
export type Result<T> = { kind: "ok"; value: T } | Unavailable;

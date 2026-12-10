import fs from "node:fs";
import path from "node:path";
import { mapInfo, mapOhlcv, mapPool } from "./coingecko";
import type { Pool, TokenSnapshot } from "./types";

const RAW_DIR = path.join(process.cwd(), "fixtures", "raw");

export function loadFixture(name: string): TokenSnapshot {
  const file = path.join(RAW_DIR, `${name}.json`);
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const pools = (raw.pools?.data ?? []).map(mapPool).filter(Boolean) as Pool[];
  return {
    info: mapInfo(raw.info, raw.address),
    pools,
    capturedAt: raw.captured_at,
    ohlcv: raw.ohlcv?.data ? mapOhlcv(raw.ohlcv) : undefined,
  };
}

export function fixtureNames(): string[] {
  return fs
    .readdirSync(RAW_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""))
    .sort();
}

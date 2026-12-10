import { buildExitModel } from "../lib/exit";
import { loadFixture, fixtureNames } from "../lib/fixtures";

const rows = fixtureNames().map((name) => {
  const s = loadFixture(name);
  const m = buildExitModel(s.info.address, s.pools, { positionUsd: 1_000 });
  return {
    token: s.info.symbol,
    price: m.priceUsd,
    pools: m.poolCount,
    liq: Math.round(m.liquidityUsd),
    cap5: Math.round(m.capacity5pctUsd),
    vol24: Math.round(m.volume24hUsd),
    band: m.band,
    why: m.reasons[0] ?? "",
  };
});
console.table(rows);

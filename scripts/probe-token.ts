import { fetchSnapshot } from "../lib/coingecko";
import { buildExitModel } from "../lib/exit";

const cands: Record<string, string> = {
  TEDDY: "DjJG7npZFWKqcNbeadW3FZ9Be8HRSPy53bMQCtBrPt6o",
  OWED: "8q9Y5i9dt4c2Esbo4zmzKxfnVCrHj9U8YneNT4HkaeaL",
  EXHIBIT: "8qGSKsaRJQub5ynRpCWNiouE64ASkHNfAfsxbhNepump",
  LARPCOIN: "DXqbNKuP7MVu1hcet7MmE3qfJw9NMbSNfiqg6wudEZ65",
};

async function main() {
for (const [name, addr] of Object.entries(cands)) {
  const r = await fetchSnapshot(addr);
  if (r.kind === "unavailable") {
    console.log(name, "UNAVAILABLE", r.reason, r.message);
    continue;
  }
  const m = buildExitModel(addr, r.snapshot.pools, { positionUsd: 10000 });
  console.log(
    name, r.snapshot.info.symbol,
    "pools:", m.poolCount,
    "liq:", Math.round(m.liquidityUsd),
    "cap5:", Math.round(m.capacity5pctUsd),
    "impact@10k:", (m.impactForPosition * 100).toFixed(2) + "%",
    "band:", m.band,
    "|", m.reasons.join(" / "),
  );
  await new Promise((res) => setTimeout(res, 1500));
}
}

main();

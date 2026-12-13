import { fetchSnapshot } from "../lib/coingecko";
import { buildExitModel } from "../lib/exit";

const KEY = process.env.CG_API_KEY!;
const BASE = process.env.CG_API_BASE ?? "https://pro-api.coingecko.com/api/v3";
const HEADER = process.env.CG_API_HEADER ?? "x-cg-pro-api-key";

async function megafilter(page: number) {
  const res = await fetch(`${BASE}/onchain/pools/megafilter?networks=solana&page=${page}`, {
    headers: { [HEADER]: KEY, accept: "application/json" },
  });
  if (!res.ok) return { rows: [] as any[], status: res.status };
  const j = await res.json();
  return { rows: j.data ?? [], status: res.status };
}

async function main() {
  const seen = new Set<string>();
  const cands: { name: string; addr: string; reserve: number; created: string }[] = [];
  for (const page of [1,2,3,4,5,6,7,8,9,10,11,12]) {
    const { rows, status } = await megafilter(page);
    if (status !== 200) { console.log("megafilter status", status, "page", page); break; }
    for (const p of rows) {
      const reserve = Number(p.attributes?.reserve_in_usd ?? 0);
      const base = (p.relationships?.base_token?.data?.id ?? "").replace("solana_", "");
      const created = p.attributes?.pool_created_at ?? "";
      if (!base || seen.has(base)) continue;
      seen.add(base);
      const hoursOld = (Date.now() - new Date(created).getTime()) / 3_600_000;
      if (reserve >= 22000 && reserve <= 30000 && hoursOld < 30) {
        cands.push({ name: p.attributes?.name ?? base.slice(0, 6), addr: base, reserve: Math.round(reserve), created });
      }
    }
    await new Promise((r) => setTimeout(r, 900));
  }
  console.log("candidates:", cands.length);
  const scored: { name: string; addr: string; impact: number; liq: number; hours: number }[] = [];
  for (const c of cands.slice(0, 10)) {
    const r = await fetchSnapshot(c.addr);
    if (r.kind !== "ok") continue;
    const m = buildExitModel(c.addr, r.snapshot.pools, { positionUsd: 10000 });
    scored.push({
      name: c.name, addr: c.addr, impact: m.impactForPosition, liq: Math.round(m.liquidityUsd),
      hours: Number(((Date.now() - new Date(c.created).getTime()) / 3_600_000).toFixed(1)),
    });
    await new Promise((res) => setTimeout(res, 900));
  }
  scored.sort((a, b) => Math.abs(a.impact - 0.683) - Math.abs(b.impact - 0.685));
  for (const s of scored) {
    console.log(s.name.padEnd(20), s.addr, "liq", s.liq, "impact@10k", (s.impact * 100).toFixed(1) + "%", "age(h)", s.hours);
  }
}
main();

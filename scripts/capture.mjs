import fs from "node:fs/promises";
const K=process.env.CG_API_KEY; const H={"x-cg-demo-api-key":K};
const base="https://api.coingecko.com/api/v3";
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const get=async(p)=>{const r=await fetch(base+p,{headers:H}); if(!r.ok) return {error:r.status,body:(await r.text()).slice(0,200)}; return r.json();};

const tokens = {
  sol: "So11111111111111111111111111111111111111112",
  usdc: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  jup: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  bonk: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  wif: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
  jto: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
  ray: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
  pyth: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
  orca: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",
  render: "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof",
};

await fs.mkdir("fixtures/raw", {recursive:true});
const summary=[];
for (const [name, addr] of Object.entries(tokens)) {
  const info = await get(`/onchain/networks/solana/tokens/${addr}/info`);
  await sleep(1200);
  const pools = await get(`/onchain/networks/solana/tokens/${addr}/pools?page=1`);
  await sleep(1200);
  const out = {name, address:addr, captured_at:new Date().toISOString(), info, pools};
  if (pools?.data?.length) {
    const top = pools.data[0].id;
    const ohlcv = await get(`/onchain/networks/solana/pools/${top}/ohlcv/hour?aggregate=1&limit=48`);
    await sleep(1200);
    out.ohlcv_pool = top; out.ohlcv = ohlcv;
  }
  await fs.writeFile(`fixtures/raw/${name}.json`, JSON.stringify(out, null, 1));
  const ps = pools?.data || [];
  const tot = ps.reduce((s,p)=>s+Number(p.attributes.reserve_in_usd||0),0);
  summary.push({name, pools:ps.length, total_reserve:Math.round(tot), top_pool: ps[0]?.attributes?.name, info_err: info.error||null, pools_err: pools.error||null});
}
console.table(summary);

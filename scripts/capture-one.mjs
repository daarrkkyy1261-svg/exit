import fs from "node:fs/promises";
const K=process.env.CG_API_KEY; const H={"x-cg-demo-api-key":K};
const base="https://api.coingecko.com/api/v3";
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const get=async(p)=>{const r=await fetch(base+p,{headers:H}); if(!r.ok) return {error:r.status,body:(await r.text()).slice(0,200)}; return r.json();};
const tokens = JSON.parse(process.argv[2]);
for (const [name, addr] of Object.entries(tokens)) {
  const info = await get(`/onchain/networks/solana/tokens/${addr}/info`);
  await sleep(2500);
  const pools = await get(`/onchain/networks/solana/tokens/${addr}/pools?page=1`);
  await sleep(2500);
  const out = {name, address:addr, captured_at:new Date().toISOString(), info, pools};
  if (pools?.data?.length) {
    const top = pools.data[0].id;
    out.ohlcv_pool = top;
    out.ohlcv = await get(`/onchain/networks/solana/pools/${top}/ohlcv/hour?aggregate=1&limit=48`);
    await sleep(2500);
  }
  await fs.writeFile(`fixtures/raw/${name}.json`, JSON.stringify(out, null, 1));
  const ps = pools?.data || [];
  const tot = ps.reduce((s,p)=>s+Number(p.attributes.reserve_in_usd||0),0);
  console.log(name, "pools:", ps.length, "reserve:", Math.round(tot), "info_err:", info.error||null, "pools_err:", pools.error||null);
}

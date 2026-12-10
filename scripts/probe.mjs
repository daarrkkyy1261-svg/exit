const K=process.env.CG_API_KEY; const H={"x-cg-demo-api-key":K};
const base="https://api.coingecko.com/api/v3";
const get=async(p)=>{const r=await fetch(base+p,{headers:H}); if(!r.ok) return {error:r.status,body:(await r.text()).slice(0,120)}; return r.json();};
for (const page of [25,60,120]) {
  const j = await get(`/onchain/networks/solana/pools?page=${page}`);
  if (j.error) { console.log(page, j); continue; }
  console.log("== page", page);
  for (const p of j.data.slice(0,6)) {
    const a=p.attributes;
    console.log([a.name, "res=$"+Math.round(a.reserve_in_usd), "vol=$"+Math.round(a.volume_usd?.h24||0), "base="+a.base_token_price_usd, "created="+(a.pool_created_at||"").slice(0,10), p.id].join(" | "));
  }
}

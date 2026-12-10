import type { PoolContribution } from "../lib/exit";
import { compactUsd, pct, price, shortAddress } from "../lib/format";

export function PoolTable({ pools }: { pools: PoolContribution[] }) {
  if (pools.length === 0) {
    return <p>No pool holds enough liquidity to count.</p>;
  }
  return (
    <div style={{ overflowX: "auto" }}>
      <table>
        <thead>
          <tr>
            <th>Pool</th>
            <th>DEX</th>
            <th className="num">Liquidity</th>
            <th className="num">24h volume</th>
            <th className="num">Share</th>
            <th className="num">Price</th>
          </tr>
        </thead>
        <tbody>
          {pools.map((c) => (
            <tr key={c.pool.id}>
              <td className="name">
                {c.pool.name}
                <div className="toksub" style={{ marginTop: 3 }}>{shortAddress(c.pool.address, 6)}</div>
              </td>
              <td>{c.pool.dex}</td>
              <td className="num">{compactUsd(c.pool.reserveInUsd)}</td>
              <td className="num">{compactUsd(c.pool.volume24hUsd)}</td>
              <td className="num">{pct(c.shareOfLiquidity, 1)}</td>
              <td className="num">{price(c.priceUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { EXAMPLES } from "../lib/examples";
import { SearchForm } from "../components/SearchForm";

export default function Home() {
  return (
    <main id="main">
      <h1>Can you actually get out of this token?</h1>
      <p className="lede">
        Every token looks liquid until you try to sell. Paste a Solana token address and the size you hold. Exit reads
        live liquidity from every Coingecko-tracked pool and tells you what your exit would really cost.
      </p>

      <SearchForm examples={EXAMPLES} />

      <div className="grid" style={{ marginTop: 44 }}>
        <div className="stat">
          <div className="k">Reads every pool</div>
          <div className="v" style={{ fontSize: 16, fontFamily: "var(--sans)", lineHeight: 1.45, color: "#c3cad0" }}>
            All the Solana pools Coingecko tracks for the token, not just the one your wallet shows.
          </div>
        </div>
        <div className="stat">
          <div className="k">Prices your exit</div>
          <div className="v" style={{ fontSize: 16, fontFamily: "var(--sans)", lineHeight: 1.45, color: "#c3cad0" }}>
            The price move your own size would cause, using the depth in each pool.
          </div>
        </div>
        <div className="stat">
          <div className="k">Shows its work</div>
          <div className="v" style={{ fontSize: 16, fontFamily: "var(--sans)", lineHeight: 1.45, color: "#c3cad0" }}>
            Every number carries its endpoint and the time it was read. No estimates, no model guesses.
          </div>
        </div>
      </div>

      <div className="section">
        <h3>Why this exists</h3>
        <p style={{ maxWidth: 700 }}>
          A market cap is not a door. A token can show millions in value and still have a few thousand dollars of real
          depth, so the person holding it finds out what it is worth only while selling it. Exit answers the one
          question that number cannot: if I wanted out at this size, how much would I actually get?
        </p>
      </div>
    </main>
  );
}

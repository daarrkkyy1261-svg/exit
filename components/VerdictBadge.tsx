import type { Band } from "../lib/exit";

const LABEL: Record<Band, string> = {
  EXITABLE: "Exitable",
  THIN: "Thin",
  TRAP: "Trap",
};

export function VerdictBadge({ band }: { band: Band }) {
  const cls = band === "EXITABLE" ? "exit" : band === "THIN" ? "thin" : "trap";
  return (
    <span className={`badge ${cls}`}>
      <span className="pip" />
      {LABEL[band]}
    </span>
  );
}

export const BAND_COLOR: Record<Band, string> = {
  EXITABLE: "#4ade80",
  THIN: "#f0b429",
  TRAP: "#ff6b6b",
};

export const BAND_SENTENCE: Record<Band, string> = {
  EXITABLE:
    "There is enough depth that a sale your size barely registers. You could get out, though not all in one order.",
  THIN:
    "You can get out, but you are a visible part of the market. Expect slippage and a worse fill than the price on screen.",
  TRAP:
    "At this size the exit is the trade. Selling would move the price hard, and that move is what you would be paid.",
};

export const BAND_RULE: Record<Band, string> = {
  EXITABLE: "Exitable needs 10x or more.",
  THIN: "Thin is between 1x and 10x.",
  TRAP: "Trap is below 1x, or no pool holds $1,000.",
};

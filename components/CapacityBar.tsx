import { compactUsd } from "../lib/format";
import { BAND_COLOR } from "./VerdictBadge";
import type { Band } from "../lib/exit";

export function CapacityBar({ size, capacity, band }: { size: number; capacity: number; band: Band }) {
  const ratio = capacity > 0 ? Math.min(1, size / capacity) : 1;
  const width = Math.max(2, ratio * 100);
  return (
    <div>
      <div className="bar">
        <span style={{ width: `${width}%`, background: BAND_COLOR[band] }} />
      </div>
      <div className="barlabels">
        <span>your {compactUsd(size)} is {capacity > 0 ? `${Math.round(ratio * 100)}%` : "all"} of what the market absorbs at a 5% move</span>
        <span>capacity {compactUsd(capacity)}</span>
      </div>
    </div>
  );
}

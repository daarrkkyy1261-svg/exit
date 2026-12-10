import type { OhlcvPoint } from "../lib/types";

export function Sparkline({ points, color = "#7dd3fc" }: { points: OhlcvPoint[]; color?: string }) {
  if (!points.length) {
    return <p className="hint">No hourly price series came back for this pool.</p>;
  }
  const closes = points.map((p) => p.close).filter((n) => Number.isFinite(n));
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || max || 1;
  const w = 320;
  const h = 90;
  const step = points.length > 1 ? w / (points.length - 1) : w;
  const xy = points.map((p, i) => [i * step, h - ((p.close - min) / span) * (h - 8) - 4]);
  const line = xy.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  const first = closes[0];
  const last = closes[closes.length - 1];
  const change = first > 0 ? (last - first) / first : 0;

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="90" preserveAspectRatio="none" role="img" aria-label="Hourly price, last 48 hours">
        <path d={area} fill={color} opacity="0.08" />
        <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="barlabels" style={{ marginTop: 8 }}>
        <span>{points.length}h of hourly closes</span>
        <span style={{ color: change >= 0 ? "#4ade80" : "#ff6b6b" }}>
          {change >= 0 ? "+" : ""}
          {(change * 100).toFixed(2)}%
        </span>
      </div>
    </div>
  );
}

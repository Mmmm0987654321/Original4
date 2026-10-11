import React, { useMemo, useState } from "react";
import { Activity, ReceiptText, BarChart3, TrendingUp } from "lucide-react";
import type { PnlTimeseries } from "../../lib/hyperliquid";

type Period = "day" | "week" | "month" | "allTime";
type Market = "all" | "spot" | "perps";
interface Props {
  period: Period;
  pnlTimeseries?: PnlTimeseries | null;
  portfolioPnl?: number | null;
  walletConnected: boolean;
  walletAddress: string;
  fills: readonly unknown[];
  loading: boolean;
  failed: boolean;
  sensitiveHidden?: boolean;
}
const usd = (value: number) => "$" + Math.abs(value).toLocaleString(undefined, {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});
const signedUsd = (value: number) => (value < 0 ? "-" : value > 0 ? "+" : "") + usd(value);

export default function AnalyticsPanel({
  period, pnlTimeseries = null, portfolioPnl = null,
  walletConnected, walletAddress, fills, loading, failed, sensitiveHidden = false
}: Props) {
  const [market, setMarket] = useState<Market>("all");
  const rawCombinedVolume = pnlTimeseries?.[period]?.vlm;
  const parsedCombinedVolume = rawCombinedVolume == null ? NaN : Number(rawCombinedVolume);
  const combinedVolume = Number.isFinite(parsedCombinedVolume) ? parsedCombinedVolume : null;
  const combinedPnl = portfolioPnl;
  const stats = useMemo(() => {
    const days = period === "day" ? 1 : period === "week" ? 7 : period === "month" ? 30 : null;
    const cutoff = days === null ? 0 : Date.now() - days * 86400000;
    const rows = (Array.isArray(fills) ? fills : []).filter((item) => {
      if (!item || typeof item !== "object") return false;
      const f = item as Record<string, unknown>;
      const timestamp = Number(f.time);
      if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp < cutoff) return false;
      const coin = typeof f.coin === "string" ? f.coin : "";
      const isSpot = coin.startsWith("@") || coin.includes("/");
      return market === "all" || (market === "spot" ? isSpot : !!coin && !isSpot);
    }) as Record<string, unknown>[];

    let volume = 0, volumeCount = 0, pnl = 0, pnlCount = 0, fee = 0, feeCount = 0;
    const orders = new Set<string>();
    let ordersComplete = true;
    for (const f of rows) {
      const px = Number(f.px), sz = Number(f.sz);
      if (Number.isFinite(px) && px > 0 && Number.isFinite(sz) && sz > 0) {
        volume += px * sz;
        volumeCount++;
      }
      const p = f.closedPnl == null ? NaN : Number(f.closedPnl);
      if (Number.isFinite(p)) { pnl += p; pnlCount++; }
      const feeToken = typeof f.feeToken === "string" ? f.feeToken.toUpperCase() : "";
      const amount = f.fee == null ? NaN : Number(f.fee);
      if ((feeToken === "USDC" || feeToken.startsWith("USDC:")) && Number.isFinite(amount)) {
        fee += amount;
        feeCount++;
      }
      if ((typeof f.oid === "number" && Number.isFinite(f.oid)) ||
          (typeof f.oid === "string" && f.oid.trim() !== "")) {
        orders.add(String(f.oid));
      } else ordersComplete = false;
    }
    return {
      count: rows.length,
      volume: rows.length > 0 && volumeCount === rows.length ? volume : null,
      pnl: rows.length > 0 && pnlCount === rows.length ? pnl : null,
      fee: rows.length > 0 && feeCount === rows.length ? fee : null,
      orders: rows.length > 0 && ordersComplete ? orders.size : null
    };
  }, [fills, period, market]);

  // The official combined PnL/volume matches Hyperliquid Portfolio's period.
  // A Spot/Perps breakdown is only a recent-fill sample, not lifetime portfolio stats.
  const combined = market === "all";
  const displayVolume = combined ? combinedVolume : stats.volume;
  const displayPnl = combined ? combinedPnl : market === "perps" ? stats.pnl : null;
  const cards = [
    { title: combined ? "Net PnL" : market === "spot" ? "Spot PnL (unavailable)" : "Closed PnL (loaded)",
      value: displayPnl === null ? "--" : signedUsd(displayPnl), Icon: TrendingUp },
    { title: combined ? "Total Volume" : "Volume (loaded)",
      value: displayVolume === null ? "--" : usd(displayVolume), Icon: BarChart3 },
    { title: "Fees (loaded USDC)",
      value: stats.fee === null ? "--" : usd(stats.fee), Icon: ReceiptText },
    { title: "Executed orders (loaded)",
      value: stats.orders === null ? "--" : stats.orders.toLocaleString(), Icon: Activity }
  ];
  return (
    <div className="space-y-2.5" id="analytics-panel-root">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Trading market">
        {([
          { id: "all", label: "Spot + Perps" },
          { id: "spot", label: "Spot" },
          { id: "perps", label: "Perps" }
        ] as const).map(item => (
          <button type="button" key={item.id} onClick={() => setMarket(item.id)}
            aria-pressed={market === item.id}
            className={"rounded-lg border px-2.5 py-1.5 text-[10px] sm:text-xs font-semibold transition-colors " +
              (market === item.id
                ? "bg-brand-overlay-normal border-brand-border text-brand-text"
                : "bg-brand-overlay-subtle border-brand-border/40 text-brand-muted hover:text-brand-text")}>
            {item.label}
          </button>
        ))}
      </div>
      {!walletConnected || !walletAddress ? (
        <p className="text-xs text-brand-muted">Connect your wallet to view analytics.</p>
      ) : <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {cards.map(({ title, value, Icon }) => (
          <div key={title} className="bg-brand-overlay-subtle border border-brand-border/50 rounded-xl p-2.5 sm:p-3 min-w-0">
            <div className="flex items-center gap-1 text-[9px] sm:text-[10px] uppercase font-bold tracking-wider text-brand-muted">
              <Icon size={12} className="shrink-0"/>
              <span className="truncate">{title}</span>
            </div>
            <span className="text-sm sm:text-lg font-mono font-bold block mt-1 text-brand-text truncate">
              {sensitiveHidden ? "••••••" : loading && !fills.length && title.includes("loaded") ? "…" : value}
            </span>
          </div>
        ))}
      </div>}
      <p className="text-[10px] leading-snug text-brand-muted">
        {combined
          ? "PnL and volume: Hyperliquid portfolio. Fees and order count: loaded recent fills (up to 2,000), not guaranteed all-time."
          : "Market breakdown: recently loaded fills only, not lifetime. Spot realized PnL is unavailable; the chart below stays combined."}
        {failed ? " Recent fill data may be stale." : ""}
      </p>
    </div>
  );
}

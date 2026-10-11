import React, { useMemo } from "react";
import { Activity, BarChart3, ReceiptText, Wallet, TrendingUp } from "lucide-react";
import type { PnlTimeseries } from "../../lib/hyperliquid";

type Period = "day" | "week" | "month" | "allTime";
type FillRow = { time: number; day: string; volume: number; feeUsd: number | null; closedPnlUsd: number | null };
interface Props {
  walletConnected: boolean;
  walletAddress: string;
  fills?: readonly unknown[];
  loading?: boolean;
  failed?: boolean;
  pnlTimeseries?: PnlTimeseries | null;
  period: Period;
  sensitiveHidden?: boolean;
}
const finite = (x: unknown): number | null => {
  if (x === null || x === undefined || x === "") return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};
const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const integer = (n: number) => new Intl.NumberFormat("en-US").format(n);
const periodLabel: Record<Period, string> = { day: "24H", week: "7D", month: "30D", allTime: "All Time" };

export default function AnalyticsPanel({
  walletConnected, walletAddress, fills = [], loading = false, failed = false,
  pnlTimeseries = null, period, sensitiveHidden = false
}: Props) {
  // Same official portfolio period volume as Funds Performance. No referral or sampled-fill totals.
  const volume = finite(pnlTimeseries?.[period]?.vlm);
  const rows = useMemo((): FillRow[] => fills.flatMap((item): FillRow[] => {
    if (!item || typeof item !== "object") return [];
    const fill = item as Record<string, unknown>;
    const time = finite(fill.time ?? fill.timestamp);
    const price = finite(fill.px ?? fill.price);
    const size = finite(fill.sz ?? fill.size);
    if (time === null || time <= 0 || price === null || size === null || price <= 0 || size <= 0) return [];
    const token = String(fill.feeToken ?? "USDC").toUpperCase();
    const isUsdcFee = token === "USDC" || token.startsWith("USDC:");
    return [{
      time, day: new Date(time).toISOString().slice(0, 10),
      volume: price * size,
      feeUsd: isUsdcFee ? finite(fill.fee) : null,
      closedPnlUsd: finite(fill.closedPnl)
    }];
  }), [fills]);
  const selected = useMemo(() => {
    const days = period === "day" ? 1 : period === "week" ? 7 : period === "month" ? 30 : null;
    const since = days === null ? 0 : Date.now() - days * 86400000;
    return rows.filter(row => row.time >= since);
  }, [rows, period]);
  const stats = useMemo(() => {
    let fees = 0, pnl = 0, feeCount = 0, pnlCount = 0;
    const daily = new Map<string, number>();
    for (const row of selected) {
      daily.set(row.day, (daily.get(row.day) ?? 0) + row.volume);
      if (row.feeUsd !== null) { fees += row.feeUsd; feeCount++; }
      if (row.closedPnlUsd !== null) { pnl += row.closedPnlUsd; pnlCount++; }
    }
    return {
      fees, pnl, feeCount, pnlCount,
      daily: [...daily].map(([date, volume]) => ({ date, volume })).sort((a,b) => a.date.localeCompare(b.date))
    };
  }, [selected]);
  const maxDay = Math.max(1, ...stats.daily.map(row => row.volume));
  const metric = [
    { name: "Hyperliquid Volume", value: volume !== null ? money(volume) : "Unavailable", Icon: BarChart3 },
    { name: "Executed fills (loaded)", value: integer(selected.length), Icon: Activity },
    { name: "Trading fees (USDC, loaded)", value: stats.feeCount ? money(stats.fees) : "Not reported", Icon: ReceiptText },
    { name: "Closed PnL (loaded fills)", value: stats.pnlCount ? money(stats.pnl) : "Not reported", Icon: TrendingUp }
  ];
  return (
    <section className="rounded-xl sm:rounded-2xl border border-brand-border/60 bg-brand-surface p-3 sm:p-4 space-y-4 text-brand-text" id="analytics-panel-root">
      <div className="border-b border-brand-border pb-3">
        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider">Analytics & Trading Fees</h3>
        <p className="mt-1 text-[11px] text-brand-muted">{periodLabel[period]} · Same Hyperliquid portfolio volume as Funds Performance</p>
      </div>
      {sensitiveHidden ? (
        <p className="py-6 text-sm text-brand-muted">Analytics hidden by your privacy settings.</p>
      ) : !walletConnected || !walletAddress ? (
        <p className="py-6 text-sm text-brand-sub flex items-center gap-2"><Wallet size={16}/> Connect your wallet to see trading analytics.</p>
      ) : (
        <>
          {failed && <p role="alert" className="text-xs text-brand-loss">Recent fill history could not refresh. Loaded fee statistics may be stale.</p>}
          {loading && !rows.length && <p className="text-xs text-brand-sub">Loading recent real fills…</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {metric.map(({name,value,Icon}) => <div key={name} className="rounded-xl border border-brand-border bg-brand-overlay-subtle p-3">
              <div className="flex items-center gap-1.5 text-[10px] text-brand-muted"><Icon size={14}/>{name}</div>
              <p className="mt-2 text-base font-semibold tabular-nums break-words">{value}</p>
            </div>)}
          </div>
          <div className="rounded-xl border border-brand-border/60 bg-brand-overlay-subtle p-3 space-y-3">
            <h4 className="text-xs font-semibold">Recently loaded fills by day (UTC)</h4>
            {stats.daily.length === 0 ? <p className="text-xs text-brand-muted">No recent fills in this period.</p> :
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {stats.daily.map(row => <div key={row.date} className="flex items-center gap-2 text-[11px]">
                  <span className="w-20 shrink-0 text-brand-muted tabular-nums">{row.date}</span>
                  <div className="h-2 flex-1 bg-brand-border/50 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-primary rounded-full" style={{width: (100 * row.volume / maxDay) + "%"}}/>
                  </div>
                  <span className="w-24 text-right tabular-nums">{money(row.volume)}</span>
                </div>)}
              </div>}
          </div>
          <p className="text-[11px] leading-relaxed text-brand-muted">
            Hyperliquid Volume is the exchange portfolio figure for the same {periodLabel[period]} period as Performance.
            Fees, fill counts, closed PnL and daily bars use only recently loaded execution fills (up to 2,000).
            All Time volume may cover more trades than the loaded-fill sample. Non-USDC-denominated fees are not
            converted to USD without verified prices.
          </p>
        </>
      )}
    </section>
  );
}

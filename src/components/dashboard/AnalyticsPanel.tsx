import React, { useMemo, useState } from "react";
import { Activity, BarChart3, ReceiptText, Wallet, TrendingUp } from "lucide-react";

type Period = "7D" | "30D" | "LOADED";
type Filter = "ALL" | "SPOT" | "PERP";
type FillRow = { time: number; day: string; volume: number; feeUsd: number | null; builderFeeUsd: number | null; closedPnlUsd: number | null; spot: boolean; };
type Props = { walletConnected: boolean; walletAddress: string; fills?: readonly unknown[]; loading?: boolean; failed?: boolean };

const finite = (x: unknown): number | null => {
  if (x === null || x === undefined || x === "") return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};
const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const integer = (n: number) => new Intl.NumberFormat("en-US").format(n);

export default function AnalyticsPanel({walletConnected, walletAddress, fills = [], loading = false, failed = false}: Props) {
  const [period, setPeriod] = useState<Period>("30D");
  const [filter, setFilter] = useState<Filter>("ALL");
  const rows = useMemo((): FillRow[] => fills.flatMap((item): FillRow[] => {
    if (!item || typeof item !== "object") return [];
    const fill = item as Record<string, unknown>;
    const time = finite(fill.time ?? fill.timestamp);
    const price = finite(fill.px ?? fill.price);
    const size = finite(fill.sz ?? fill.size);
    if (time === null || time <= 0 || price === null || size === null || price <= 0 || size <= 0) return [];
    const token = String(fill.feeToken ?? "USDC").toUpperCase();
    const inUsd = token === "USDC" || token.startsWith("USDC:");
    const coin = String(fill.coin ?? "");
    return [{time, day: new Date(time).toISOString().slice(0,10), volume: price*size,
      feeUsd: inUsd ? finite(fill.fee) : null,
      builderFeeUsd: inUsd ? finite(fill.builderFee) : null,
      closedPnlUsd: finite(fill.closedPnl),
      spot: coin.startsWith("@") || fill.isSpot === true}];
  }), [fills]);
  const selected = useMemo(() => {
    const since = period === "LOADED" ? 0 : Date.now() - (period === "7D" ? 7 : 30) * 86400000;
    return rows.filter(r => r.time >= since && (filter === "ALL" || (filter === "SPOT" ? r.spot : !r.spot)));
  }, [rows, period, filter]);
  const stats = useMemo(() => {
    let volume = 0, fees = 0, builder = 0, pnl = 0, feeCount = 0, builderCount = 0, pnlCount = 0;
    const daily = new Map<string, number>();
    for (const row of selected) {
      volume += row.volume;
      daily.set(row.day, (daily.get(row.day) ?? 0) + row.volume);
      if (row.feeUsd !== null) { fees += row.feeUsd; feeCount++; }
      if (row.builderFeeUsd !== null) { builder += row.builderFeeUsd; builderCount++; }
      if (row.closedPnlUsd !== null) { pnl += row.closedPnlUsd; pnlCount++; }
    }
    return {volume, fees, builder, pnl, feeCount, builderCount, pnlCount,
      daily: [...daily].map(([date, volume]) => ({date, volume})).sort((a,b) => a.date.localeCompare(b.date))};
  }, [selected]);
  const maxDay = Math.max(1, ...stats.daily.map(d=>d.volume));
  const metric = [
    {name:"Executed fills", value: integer(selected.length), Icon:Activity},
    {name:"Trading volume", value: money(stats.volume), Icon:BarChart3},
    {name:"Reported fees (USDC)", value: stats.feeCount ? money(stats.fees) : "Not reported", Icon:ReceiptText},
    {name:"Builder fees included (USDC)", value: stats.builderCount ? money(stats.builder) : "Not reported", Icon:ReceiptText},
    {name:"Closed PnL reported", value: stats.pnlCount ? money(stats.pnl) : "Not reported", Icon:TrendingUp},
  ];
  return (
    <section className="space-y-5 text-brand-text" id="analytics-panel-root">
      <div className="border-b border-brand-border pb-4">
        <h1 className="text-xl md:text-2xl font-semibold">Analytics & Fees</h1>
        <p className="text-xs text-brand-muted mt-1">Trading data from actual Hyperliquid fills, not estimates or simulated activity.</p>
      </div>
      {!walletConnected || !walletAddress ? (
        <div className="rounded-xl border border-brand-border bg-brand-surface p-5 text-brand-sub flex items-center gap-2"><Wallet size={17}/> Connect your wallet to view analytics.</div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {(["7D","30D","LOADED"] as const).map(p => <button key={p} type="button" onClick={()=>setPeriod(p)}
              className={"rounded-lg border px-3 py-2 text-xs " + (period===p?"border-brand-primary bg-brand-primary/10":"border-brand-border bg-brand-surface")}>{p==="LOADED"?"All loaded":p}</button>)}
            <span className="w-2" />
            {(["ALL","SPOT","PERP"] as const).map(k => <button key={k} type="button" onClick={()=>setFilter(k)}
              className={"rounded-lg border px-3 py-2 text-xs " + (filter===k?"border-brand-primary bg-brand-primary/10":"border-brand-border bg-brand-surface")}>{k==="ALL"?"Spot + Perp":k}</button>)}
          </div>
          {failed && <p role="alert" className="text-xs text-brand-loss">Hyperliquid fill history could not refresh. Data may be stale.</p>}
          {loading && !rows.length && <p className="text-xs text-brand-sub">Loading real fills…</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {metric.map(({name,value,Icon})=><div key={name} className="rounded-xl border border-brand-border bg-brand-surface p-4">
              <div className="flex gap-2 items-center text-xs text-brand-muted"><Icon size={15}/>{name}</div>
              <div className="text-lg mt-2 font-semibold break-words tabular-nums">{value}</div>
            </div>)}
          </div>
          <div className="rounded-xl border border-brand-border bg-brand-surface p-4 space-y-3">
            <h2 className="text-sm font-semibold">Executed volume by day (UTC)</h2>
            {stats.daily.length === 0 ? <p className="text-xs text-brand-muted">No fills found in this selection.</p> :
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {stats.daily.map(d=><div key={d.date} className="flex gap-2 items-center text-[11px]">
                  <span className="w-20 shrink-0 text-brand-muted tabular-nums">{d.date}</span>
                  <div className="h-2 flex-1 bg-brand-overlay-normal rounded-full overflow-hidden">
                    <div className="h-full bg-brand-primary rounded-full" style={{width: (100*d.volume/maxDay)+"%"}}/>
                  </div>
                  <span className="w-24 text-right tabular-nums">{money(d.volume)}</span>
                </div>)}
              </div>}
          </div>
          <p className="text-xs leading-relaxed text-brand-muted">
            Coverage: {integer(rows.length)} recently loaded fills (up to 2,000). "All loaded" does not mean lifetime.
            Reported fee includes the optional builder fee; the two numbers must NOT be added together.
            Builder fees may belong to OTHER trading frontends; this is not a verified HideDex-only revenue statement.
            Non-USDC token-denominated fees are excluded from USD totals rather than guessed. Closed PnL is
            exchange-reported and shown separately from fees.
          </p>
        </>
      )}
    </section>
  );
}

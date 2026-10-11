import React, { useMemo, useState } from "react";
import { Activity, BarChart3, ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { getBuilderAddress } from "../../lib/hyperliquid";

type Period = "day" | "week" | "month" | "loaded";
type VerifiedFill = {
  time: number; day: string; volume: number;
  fee: number | null; pnl: number | null;
};
interface Props {
  walletConnected: boolean;
  walletAddress: string;
  fills?: readonly unknown[];
  loading?: boolean;
  failed?: boolean;
  sensitiveHidden?: boolean;
}
const finite = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};
const usd = (amount: number) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2
}).format(amount);
const periodNames: Record<Period, string> = {
  day: "24H", week: "7D", month: "30D", loaded: "Loaded"
};

/**
 * Strict builder attribution. Hyperliquid standard userFills does NOT promise
 * a builder-address field, only optional builderFee. A positive builderFee
 * never proves this was a HideDex trade: another frontend can charge one too.
 * If the public API does not supply the matching builder address, show
 * "Awaiting verification", NOT invented PnL / fees / zero transactions.
 *
 * A dedicated server archive importer of official builder_fills CSV.LZ4 is
 * required for complete lifetime HideDex-only data.
 */
export default function AnalyticsPanel({
  walletConnected, walletAddress, fills = [], loading = false, failed = false,
  sensitiveHidden = false
}: Props) {
  const [period, setPeriod] = useState<Period>("loaded");
  const builder = getBuilderAddress().toLowerCase();

  const verified = useMemo((): VerifiedFill[] => {
    return fills.flatMap((input): VerifiedFill[] => {
      if (!input || typeof input !== "object") return [];
      const row = input as Record<string, unknown>;
      const attributedBuilder =
        typeof row.builder === "string" ? row.builder :
        typeof row.builderAddress === "string" ? row.builderAddress :
        typeof row.builderCode === "string" ? row.builderCode : null;
      if (!attributedBuilder || attributedBuilder.toLowerCase() !== builder) return [];
      const time = finite(row.time);
      const price = finite(row.px);
      const size = finite(row.sz);
      if (time === null || time <= 0 || price === null || size === null || price <= 0 || size <= 0) return [];
      const token = String(row.feeToken ?? "").toUpperCase();
      const fee = token === "USDC" || token.startsWith("USDC:") ? finite(row.fee) : null;
      return [{
        time, day: new Date(time).toISOString().slice(0, 10),
        volume: price * size,
        fee, pnl: finite(row.closedPnl)
      }];
    });
  }, [fills, builder]);

  const selected = useMemo(() => {
    const days = period === "day" ? 1 : period === "week" ? 7 : period === "month" ? 30 : null;
    const since = days === null ? 0 : Date.now() - days * 86_400_000;
    return verified.filter(row => row.time >= since);
  }, [verified, period]);

  const totals = useMemo(() => {
    let volume = 0, fee = 0, pnl = 0;
    let feeCount = 0, pnlCount = 0;
    for (const row of selected) {
      volume += row.volume;
      if (row.fee !== null) { fee += row.fee; feeCount++; }
      if (row.pnl !== null) { pnl += row.pnl; pnlCount++; }
    }
    return { volume, fee, pnl, feeCount, pnlCount };
  }, [selected]);

  const verifiedData = verified.length > 0;
  const feeComplete = selected.length > 0 && totals.feeCount === selected.length;
  const pnlComplete = selected.length > 0 && totals.pnlCount === selected.length;
  const unavailable = "Awaiting verification";
  const metrics = [
    { title: "HideDex trading volume", value: verifiedData ? usd(totals.volume) : unavailable, Icon: BarChart3 },
    { title: "HideDex executed fills", value: verifiedData ? selected.length.toLocaleString("en-US") : unavailable, Icon: Activity },
    { title: "Trading fees (USDC)", value: verifiedData && feeComplete ? usd(totals.fee) : unavailable, Icon: ReceiptText },
    { title: "Realized PnL after fees (USDC)", value: verifiedData && feeComplete && pnlComplete ?
        (totals.pnl - totals.fee >= 0 ? "+" : "") + usd(totals.pnl - totals.fee) : unavailable, Icon: TrendingUp }
  ];
  return (
    <section id="analytics-panel-root" className="rounded-xl sm:rounded-2xl border border-brand-border/60 bg-brand-surface p-3 sm:p-4 space-y-3">
      <header className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-brand-text text-xs sm:text-sm font-bold uppercase tracking-wider">HideDex Trading Activity</h3>
        <div className="flex gap-1 rounded-lg border border-brand-border/40 bg-brand-overlay-subtle p-1">
          {(["day","week","month","loaded"] as const).map(p => (
            <button key={p} type="button" onClick={() => setPeriod(p)}
              className={"rounded-md px-2 py-1 text-[10px] sm:text-xs font-semibold " +
                (p === period ? "bg-brand-surface text-brand-text shadow-xs" : "text-brand-muted hover:text-brand-text")}>
              {periodNames[p]}
            </button>
          ))}
        </div>
      </header>
      {sensitiveHidden ? <p className="text-brand-muted text-xs py-4">Hidden by your privacy settings.</p> :
      !walletConnected || !walletAddress ? (
        <p className="text-brand-muted text-xs flex items-center gap-2 py-4"><Wallet size={16}/> Connect your wallet.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {metrics.map(({title,value,Icon}) => (
              <div key={title} className="bg-brand-overlay-subtle border border-brand-border/50 rounded-xl p-3">
                <p className="text-[10px] sm:text-xs text-brand-muted flex items-center gap-2"><Icon size={14}/>{title}</p>
                <p className={"mt-1 text-brand-text font-semibold tabular-nums break-words " + (verifiedData ? "text-lg" : "text-sm")}>{value}</p>
              </div>
            ))}
          </div>
          {failed && <p role="alert" className="text-[11px] text-brand-loss">Exchange fill history could not refresh.</p>}
          {loading && <p className="text-[11px] text-brand-muted">Checking exchange activity…</p>}
          {!verifiedData && (
            <p className="text-xs text-brand-muted">
              Only fills proven to use the HideDex builder address will count.
              Hyperliquid's normal wallet history does not identify the builder; the official
              builder-fills archive must be connected before exact historical results can appear.
            </p>
          )}
          {verifiedData && <p className="text-[11px] text-brand-muted">
            Only directly builder-attributed fills from the loaded history are counted.
            Full lifetime results require the official builder archive; open-position PnL and funding are excluded.
          </p>}
        </>
      )}
    </section>
  );
}

/**
 * Read-only Hyperliquid balance-event normalization.
 * Never invent an EVM sender, destination, network fee or confirmation count:
 * HyperCore ledger hashes are not necessarily source-chain transaction hashes.
 */
export type HyperliquidActivityKind =
  "DEPOSIT" | "WITHDRAWAL" | "TRANSFER" | "FUNDING";

export interface HyperliquidActivityRow {
  id: string;
  /** Queried Hyperliquid account wallet, not a proven bridge sender. */
  accountWallet: string | null;
  kind: HyperliquidActivityKind;
  sourceType: string;
  label: string;
  direction: "IN" | "OUT" | "INTERNAL";
  timestampMs: number;
  hash: string | null;
  asset: string;
  amount: string | null;
  from: string | null;
  to: string | null;
  fromAccount: string | null;
  toAccount: string | null;
  fee: string | null;
  feeAsset: string | null;
  fundingRate: string | null;
  positionSize: string | null;
  market: string | null;
  status: "RECORDED";
}

export type RawLedgerItem = Record<string, unknown>;

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}
function numeric(value: unknown): string | null {
  if ((typeof value !== "string" && typeof value !== "number") ||
      String(value).trim() === "") return null;
  const text = String(value).trim();
  return /^[+-]?(?:\d+)(?:\.\d+)?$/.test(text) &&
    Number.isFinite(Number(text)) ? text : null;
}
function validAddress(value: unknown): string | null {
  return typeof value === "string" && /^0x[0-9a-fA-F]{40}$/.test(value) ? value : null;
}
function validHash(value: unknown): string | null {
  return typeof value === "string" && /^0x[0-9a-fA-F]{64}$/.test(value) ? value : null;
}
function timestamp(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  const ms = n < 100_000_000_000 ? n * 1000 : n;
  return ms > 0 && ms <= 8_640_000_000_000_000 ? ms : null;
}
function addressEquals(a: string | null, b: string): boolean {
  return Boolean(a && a.toLowerCase() === b.toLowerCase());
}
function token(value: unknown, fallback = "USDC"): string {
  const t = typeof value === "string" ? value.trim() : "";
  return (t.split(":")[0] || fallback).slice(0, 32);
}
function stableId(kind: string, ms: number, hash: string | null, delta: Record<string, unknown>): string {
  const fields = Object.keys(delta).sort().map(k => [k, delta[k]]);
  return kind + ":" + ms + ":" + (hash || "-") + ":" + JSON.stringify(fields);
}

/** Only classify supported balance events. Unrecognized events are not presented as a deposit. */
export function normalizeHyperliquidActivity(
  nonFunding: readonly unknown[] | null | undefined,
  funding: readonly unknown[] | null | undefined,
  walletAddress: string,
): HyperliquidActivityRow[] {
  const rows: HyperliquidActivityRow[] = [];
  const wallet = validAddress(walletAddress) || "";
  for (const item of Array.isArray(nonFunding) ? nonFunding : []) {
    const entry = obj(item);
    const delta = obj(entry.delta);
    const type = String(delta.type || "");
    const ms = timestamp(entry.time);
    if (!ms) continue;
    let kind: HyperliquidActivityKind;
    let label = "";
    let direction: HyperliquidActivityRow["direction"] = "INTERNAL";
    let amount: string | null = null;
    let asset = "USDC";
    let from: string | null = null;
    let to: string | null = null;
    let fromAccount: string | null = null;
    let toAccount: string | null = null;
    switch (type) {
      case "deposit":
        kind = "DEPOSIT"; label = "Deposit"; direction = "IN";
        amount = numeric(delta.usdc);
        toAccount = "Hyperliquid account";
        break;
      case "withdraw":
      case "withdrawal":
        kind = "WITHDRAWAL"; label = "Withdrawal"; direction = "OUT";
        amount = numeric(delta.usdc);
        fromAccount = "Hyperliquid account";
        to = validAddress(delta.destination);
        break;
      case "internalTransfer":
      case "spotTransfer":
      case "send": {
        kind = "TRANSFER"; label = type === "spotTransfer" ? "Spot transfer"
          : type === "send" ? "Asset transfer" : "Internal transfer";
        from = validAddress(delta.user);
        to = validAddress(delta.destination);
        direction = addressEquals(from, wallet) && !addressEquals(to, wallet) ? "OUT" :
          addressEquals(to, wallet) && !addressEquals(from, wallet) ? "IN" : "INTERNAL";
        asset = type === "spotTransfer" || type === "send" ? token(delta.token) : "USDC";
        amount = numeric(type === "internalTransfer" ? delta.usdc : delta.amount);
        if (typeof delta.sourceDex === "string" && delta.sourceDex) fromAccount = "Hyperliquid " + delta.sourceDex;
        if (typeof delta.destinationDex === "string" && delta.destinationDex) toAccount = "Hyperliquid " + delta.destinationDex;
        break;
      }
      case "accountClassTransfer":
        kind = "TRANSFER"; label = "Spot / Perp transfer";
        amount = numeric(delta.usdc);
        fromAccount = delta.toPerp === true ? "Hyperliquid Spot" : "Hyperliquid Perpetual";
        toAccount = delta.toPerp === true ? "Hyperliquid Perpetual" : "Hyperliquid Spot";
        break;
      case "subAccountTransfer":
        kind = "TRANSFER"; label = "Sub-account transfer";
        amount = numeric(delta.usdc);
        from = validAddress(delta.user);
        to = validAddress(delta.destination);
        direction = addressEquals(from, wallet) && !addressEquals(to, wallet) ? "OUT" :
          addressEquals(to, wallet) && !addressEquals(from, wallet) ? "IN" : "INTERNAL";
        break;
      default:
        continue;
    }
    const hash = validHash(entry.hash);
    const fee = numeric(delta.fee);
    rows.push({
      id: stableId(type, ms, hash, delta), accountWallet: wallet || null, kind, sourceType: type, label, direction,
      timestampMs: ms, hash, asset, amount, from, to, fromAccount, toAccount,
      fee, feeAsset: fee ? token(delta.feeToken) : null,
      fundingRate: null, positionSize: null, market: null, status: "RECORDED",
    });
  }
  for (const item of Array.isArray(funding) ? funding : []) {
    const entry = obj(item);
    const delta = obj(entry.delta);
    const ms = timestamp(entry.time);
    if (!ms) continue;
    const amount = numeric(delta.usdc);
    const market = typeof delta.coin === "string" && delta.coin ? delta.coin : null;
    // Funding is a signed payment: positive means received, negative means paid.
    if (amount === null || market === null) continue;
    const hash = validHash(entry.hash);
    rows.push({
      id: stableId("funding", ms, hash, delta), accountWallet: wallet || null,
      kind: "FUNDING", sourceType: "funding",
      label: Number(amount) >= 0 ? "Funding received" : "Funding paid",
      direction: Number(amount) >= 0 ? "IN" : "OUT",
      timestampMs: ms, hash, asset: "USDC", amount, from: null, to: null,
      fromAccount: "Hyperliquid funding", toAccount: market + " perpetual",
      fee: null, feeAsset: null, fundingRate: numeric(delta.fundingRate),
      positionSize: numeric(delta.szi), market, status: "RECORDED",
    });
  }
  const seen = new Set<string>();
  return rows.filter(row => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  }).sort((a, b) => b.timestampMs - a.timestampMs || a.id.localeCompare(b.id));
}

export function mergeHyperliquidActivity(
  current: readonly HyperliquidActivityRow[],
  incoming: readonly HyperliquidActivityRow[],
): HyperliquidActivityRow[] {
  const entries = new Map<string, HyperliquidActivityRow>();
  for (const row of [...current, ...incoming]) entries.set(row.id, row);
  return [...entries.values()].sort((a, b) => b.timestampMs - a.timestampMs || a.id.localeCompare(b.id));
}

export function hyperliquidExplorerUrl(hash: string | null): string | null {
  return validHash(hash) ? "https://app.hyperliquid.xyz/explorer/tx/" + hash : null;
}

export interface HyperliquidWindowResult {
  nonFunding: unknown[];
  funding: unknown[];
  truncated: boolean;
  ledgerError: string | null;
  fundingError: string | null;
}

/**
 * Query one bounded history window. Official time-range endpoints cap responses;
 * split dense ranges instead of silently dropping older entries.
 * A request budget stops runaway API reads; partial results are flagged.
 */
export async function fetchHyperliquidActivityWindow(
  ledgerReader: (start: number, end: number) => Promise<unknown>,
  fundingReader: (start: number, end: number) => Promise<unknown>,
  start: number,
  end: number,
  maxCallsPerSource = 16,
): Promise<HyperliquidWindowResult> {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start) {
    throw new Error("Invalid transaction history date range.");
  }
  async function readWindow(reader: (s:number,e:number)=>Promise<unknown>) {
    let calls = 0;
    let truncated = false;
    async function go(s:number,e:number,depth:number):Promise<unknown[]> {
      if (calls >= maxCallsPerSource) { truncated = true; return []; }
      calls++;
      const result = await reader(s,e);
      if (!Array.isArray(result)) throw new Error("Exchange returned an invalid history response.");
      // Conservatively assume the documented 500-record time-window cap.
      if (result.length >= 500 && depth < 12 && e-s >= 2000 && calls+2 <= maxCallsPerSource) {
        const midpoint = Math.floor((s+e)/2);
        const left = await go(s,midpoint,depth+1);
        const right = await go(midpoint+1,e,depth+1);
        return [...left,...right];
      }
      if (result.length >= 500) truncated = true;
      return result;
    }
    const entries = await go(start,end,0);
    return {entries,truncated};
  }
  const [ledger,funding] = await Promise.allSettled([
    readWindow(ledgerReader), readWindow(fundingReader),
  ]);
  return {
    nonFunding: ledger.status === "fulfilled" ? ledger.value.entries : [],
    funding: funding.status === "fulfilled" ? funding.value.entries : [],
    truncated: ledger.status === "fulfilled" && ledger.value.truncated ||
      funding.status === "fulfilled" && funding.value.truncated,
    ledgerError: ledger.status === "rejected"
      ? ledger.reason instanceof Error ? ledger.reason.message : "Deposit/transfer history unavailable."
      : null,
    fundingError: funding.status === "rejected"
      ? funding.reason instanceof Error ? funding.reason.message : "Funding history unavailable."
      : null,
  };
}

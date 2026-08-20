/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OpenOrder, Position } from "../../types";

export interface StandardOrderParams {
  symbol: string;
  side: "BUY" | "SELL";
  price: number;
  size: number;
  type: "LIMIT" | "MARKET" | "STOP" | "TP_SL";
  leverage?: number;
  reduceOnly?: boolean;
  timeInForce?: "GTC" | "IOC" | "ALO" | "FOK";
  stopPrice?: number;
  tpPrice?: number;
  slPrice?: number;
}

export interface UnifiedExchangePayload {
  payloadId: string;
  exchange: string;
  action: string;
  data: any;
  timestamp: number;
}

class ExchangeAdapterService {
  private currentExchange = "hyperliquid";

  public buildOrderPayload(params: StandardOrderParams): UnifiedExchangePayload {
    this.validateOrder(params);
    this.validateTimeInForce(params.timeInForce);

    // Structure a professional standard exchange payload
    const action = params.type === "MARKET" ? "place_market" : "place_limit";
    const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now().toString(36);
    
    return {
      payloadId: "payload-" + id,
      exchange: this.currentExchange,
      action,
      data: {
        coin: params.symbol.toUpperCase(),
        is_buy: params.side === "BUY",
        quantity: params.size,
        price: params.price,
        reduce_only: !!params.reduceOnly,
        order_type: {
          type: params.type,
          tif: params.timeInForce || "GTC",
          trigger_px: params.stopPrice || undefined,
        },
        leverage: params.leverage || 10,
      },
      timestamp: Date.now(),
    };
  }

  public validateOrder(params: StandardOrderParams): void {
    if (!params.symbol) {
      throw new Error("Validation Error: Token Symbol is required.");
    }
    if (params.size <= 0) {
      throw new Error("Validation Error: Order size must be greater than 0.");
    }
    if (params.type !== "MARKET" && params.price <= 0) {
      throw new Error("Validation Error: Limit/Stop price must be greater than 0.");
    }
  }

  public validateTimeInForce(tif?: string): void {
    if (tif && !["GTC", "IOC", "ALO", "FOK"].includes(tif)) {
      throw new Error(`Validation Error: Invalid Time In Force value: ${tif}`);
    }
  }

  // --- Mapper functions for future-proof API responses ---

  public mapToPositions(rawPositions: any[]): Position[] {
    return rawPositions.map((pos, idx) => ({
      id: pos.id || `pos-mapped-${idx}`,
      symbol: pos.symbol || pos.coin || "",
      type: pos.type || (pos.size >= 0 ? "LONG" : "SHORT"),
      leverage: pos.leverage || 10,
      size: Math.abs(pos.size),
      entryPrice: pos.entryPrice || pos.entryPx || 0,
      markPrice: pos.markPrice || pos.markPx || 0,
      liqPrice: pos.liqPrice || pos.liquidationPx || 0,
      margin: pos.margin || pos.marginUsed || 0,
      unrealizedPnl: pos.unrealizedPnl || 0,
      unrealizedPnlPercent: pos.unrealizedPnlPercent || 0,
      isSpot: !!pos.isSpot,
    }));
  }

  public mapToOpenOrders(rawOrders: any[]): OpenOrder[] {
    return rawOrders.map((ord) => ({
      id: ord.id || ord.oid || "",
      symbol: ord.symbol || ord.coin || "",
      type: ord.type || "LIMIT",
      side: ord.side || (ord.side_flag === "B" ? "BUY" : "SELL"),
      price: ord.price || ord.limitPx || 0,
      size: ord.size || ord.origSz || 0,
      filled: ord.filled || 0,
      status: ord.status || "OPEN",
      timestamp: ord.timestamp || new Date().toLocaleString(),
      reduceOnly: !!ord.reduceOnly,
      timeInForce: ord.timeInForce || "GTC",
    }));
  }
}

export const ExchangeAdapter = new ExchangeAdapterService();

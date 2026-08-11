/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ParsedPosition {
  symbol: string;
  size: number;
  entryPrice: number;
  positionValue: number;
  unrealizedPnl: number;
  liquidationPrice: number | null;
  leverage: number;
  marginUsed: number;
  maxLeverage: number;
}

export interface ParsedBalance {
  totalEquity: number;
  accountValue: number;
  withdrawable: number;
  freeCollateral: number;
  marginUsed: number;
  cumLedgerPnl: number;
}

export interface ParsedOpenOrder {
  orderId: number;
  cloid?: string;
  symbol: string;
  isBuy: boolean;
  price: number;
  size: number;
  origSize: number;
  timestamp: number;
  status: string;
}

export interface ParsedFill {
  fillId: string;
  orderId: number;
  symbol: string;
  isBuy: boolean;
  price: number;
  size: number;
  fee: number;
  pnl: number;
  timestamp: number;
}

export class ResponseParser {
  /**
   * Parses Hyperliquid clearinghouseState REST response into structured balance & position data
   */
  public static parseClearinghouseState(data: any): {
    balance: ParsedBalance;
    positions: ParsedPosition[];
  } {
    const marginSummary = data?.marginSummary || {};
    const assetPositions = data?.assetPositions || [];

    const totalEquity = parseFloat(marginSummary.accountValue || '0');
    const totalMarginUsed = parseFloat(marginSummary.totalMarginUsed || '0');
    const withdrawable = parseFloat(data?.withdrawable || '0');

    const balance: ParsedBalance = {
      totalEquity,
      accountValue: totalEquity,
      withdrawable,
      freeCollateral: Math.max(0, totalEquity - totalMarginUsed),
      marginUsed: totalMarginUsed,
      cumLedgerPnl: parseFloat(data?.cumLedger || '0'),
    };

    const positions: ParsedPosition[] = assetPositions
      .map((item: any) => {
        const pos = item?.position;
        if (!pos) return null;

        const sz = parseFloat(pos.szi || '0');
        if (sz === 0) return null;

        const entryPx = parseFloat(pos.entryPx || '0');
        const posVal = parseFloat(pos.positionValue || '0');
        const unrealizedPnl = parseFloat(pos.unrealizedPnl || '0');
        const liqPx = pos.liquidationPx ? parseFloat(pos.liquidationPx) : null;
        const leverage = pos.leverage?.value ? parseFloat(pos.leverage.value) : 1;
        const marginUsed = parseFloat(pos.marginUsed || '0');
        const maxLeverage = pos.leverage?.raw ? parseInt(pos.leverage.raw, 10) : 50;

        return {
          symbol: pos.coin || 'UNKNOWN',
          size: sz,
          entryPrice: entryPx,
          positionValue: Math.abs(posVal),
          unrealizedPnl,
          liquidationPrice: liqPx,
          leverage,
          marginUsed,
          maxLeverage,
        };
      })
      .filter((p: ParsedPosition | null): p is ParsedPosition => p !== null);

    return { balance, positions };
  }

  /**
   * Parses Hyperliquid openOrders REST response
   */
  public static parseOpenOrders(data: any[]): ParsedOpenOrder[] {
    if (!Array.isArray(data)) return [];

    return data.map((item) => ({
      orderId: item.oid,
      cloid: item.cloid,
      symbol: item.coin,
      isBuy: item.side === 'B' || item.isBuy === true,
      price: parseFloat(item.limitPx || item.px || '0'),
      size: parseFloat(item.sz || '0'),
      origSize: parseFloat(item.origSz || item.sz || '0'),
      timestamp: item.timestamp || Date.now(),
      status: 'OPEN',
    }));
  }

  /**
   * Parses Hyperliquid userFills REST response
   */
  public static parseUserFills(data: any[]): ParsedFill[] {
    if (!Array.isArray(data)) return [];

    return data.map((item) => ({
      fillId: String(item.tid || item.hash || Math.random()),
      orderId: item.oid,
      symbol: item.coin,
      isBuy: item.side === 'B' || item.dir === 'Open Long' || item.dir === 'Close Short',
      price: parseFloat(item.px || '0'),
      size: parseFloat(item.sz || '0'),
      fee: parseFloat(item.fee || '0'),
      pnl: parseFloat(item.closedPnl || '0'),
      timestamp: item.time || Date.now(),
    }));
  }

  /**
   * Parses Hyperliquid /exchange POST response
   */
  public static parseExchangeResponse(res: any): {
    success: boolean;
    orderId?: number;
    error?: string;
    raw: any;
  } {
    if (res?.status === 'ok') {
      const respData = res.response?.data;
      const statuses = respData?.statuses;

      if (Array.isArray(statuses) && statuses.length > 0) {
        const firstStatus = statuses[0];
        if (firstStatus?.filled) {
          return { success: true, orderId: firstStatus.filled.oid, raw: res };
        }
        if (firstStatus?.resting) {
          return { success: true, orderId: firstStatus.resting.oid, raw: res };
        }
        if (firstStatus?.error) {
          return { success: false, error: firstStatus.error, raw: res };
        }
      }
      return { success: true, raw: res };
    }

    if (res?.status === 'err') {
      return { success: false, error: String(res.response || 'Exchange returned error'), raw: res };
    }

    return { success: false, error: 'Unknown response format', raw: res };
  }
}

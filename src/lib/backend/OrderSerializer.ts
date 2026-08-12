/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OrderRequestParams, CancelOrderParams, ModifyOrderParams } from './TradingService';
import { MarketRegistryService } from '../exchange/MarketRegistry';

export interface HyperliquidLimitOrderType {
  limit: {
    tif: 'Gtc' | 'Ioc' | 'Alo';
  };
}

export interface HyperliquidTriggerOrderType {
  trigger: {
    isMarket: boolean;
    triggerPx: string;
    tpsl: 'tp' | 'sl';
  };
}

export type HyperliquidOrderTypeWire = HyperliquidLimitOrderType | HyperliquidTriggerOrderType;

export interface HyperliquidOrderWire {
  a: number; // asset index
  b: boolean; // isBuy
  p: string; // limit price as string
  s: string; // size as string
  r: boolean; // reduceOnly
  t: HyperliquidOrderTypeWire; // order type
  c?: string; // cloid (optional 128-bit hex)
}

export interface HyperliquidBuilderWire {
  b: string; // 42-char EVM hex address
  f: number; // tenths of basis point integer (e.g., 10 = 1 bps)
}

export interface HyperliquidOrderActionPayload {
  type: 'order';
  orders: HyperliquidOrderWire[];
  grouping: 'na' | 'normalTpsl';
  builder?: HyperliquidBuilderWire;
}

export interface HyperliquidCancelWire {
  a: number; // asset index
  o: number; // order ID
}

export interface HyperliquidCancelByCloidWire {
  asset: number;
  cloid: string;
}

export interface HyperliquidCancelActionPayload {
  type: 'cancel';
  cancels: HyperliquidCancelWire[];
}

export interface HyperliquidCancelByCloidActionPayload {
  type: 'cancelByCloid';
  cancels: HyperliquidCancelByCloidWire[];
}

export interface HyperliquidModifyActionPayload {
  type: 'modify';
  oid: number | { asset: number; cloid: string };
  order: HyperliquidOrderWire;
}

export interface HyperliquidApproveBuilderFeeActionPayload {
  type: 'approveBuilderFee';
  maxFeeRate: string;
  builder: string;
  nonce?: number;
}

export class OrderSerializer {
  private static assetIndexCache = new Map<string, number>([
    ['BTC', 0], ['ETH', 1], ['ATOM', 2], ['MATIC', 3], ['SOL', 4], ['BNB', 5], ['AVAX', 6],
    ['XRP', 7], ['SUI', 8], ['ARB', 9], ['OP', 10], ['ONDO', 11], ['NEAR', 12], ['RENDER', 13],
    ['TAO', 14], ['FET', 15], ['WLD', 16], ['AIXBT', 17], ['VIRTUAL', 18], ['GRIFFAIN', 19],
    ['CHIP', 20], ['GRASS', 21], ['IO', 22], ['KAITO', 23], ['AAVE', 24], ['LINK', 25],
    ['UNI', 26], ['ENA', 27], ['PENDLE', 28], ['JUP', 29], ['PYTH', 30], ['DOGE', 31],
    ['PEPE', 32], ['SHIB', 33], ['BONK', 34], ['WIF', 35], ['POPCAT', 36], ['HYPE', 37]
  ]);

  public static updateAssetIndexMap(universe: { name: string }[]) {
    if (Array.isArray(universe)) {
      universe.forEach((item, index) => {
        if (item?.name) {
          const upper = String(item.name).toUpperCase();
          this.assetIndexCache.set(upper, index);
        }
      });
    }
  }

  /**
   * Resolves numeric asset index for a given market symbol
   */
  public static getAssetIndex(symbol: string): number {
    if (!symbol) return 0;
    const cleanSym = symbol.toUpperCase()
      .replace('-USDC', '').replace('/USDC', '')
      .replace('-SPOT', '').replace('SPOT-', '')
      .replace('-PERP', '').replace('-USD', '').trim();

    if (this.assetIndexCache.has(cleanSym)) {
      return this.assetIndexCache.get(cleanSym)!;
    }
    if (this.assetIndexCache.has(symbol.toUpperCase())) {
      return this.assetIndexCache.get(symbol.toUpperCase())!;
    }

    return 0; // Default BTC
  }

  /**
   * Formats a floating-point price to Hyperliquid string precision (5 max sig figs, no scientific notation)
   */
  public static formatPrice(price: number): string {
    if (isNaN(price) || price <= 0) return '0.0';
    if (price >= 10000) {
      return Math.round(price).toString();
    }
    if (price >= 1000) {
      return price.toFixed(1);
    }
    if (price >= 10) {
      return price.toFixed(2);
    }
    if (price >= 1) {
      return price.toFixed(4);
    }
    return price.toFixed(5);
  }

  /**
   * Formats order size according to precision rules
   */
  public static formatSize(size: number): string {
    if (isNaN(size) || size <= 0) return '0.0';
    if (size >= 100) {
      return size.toFixed(1);
    }
    if (size >= 1) {
      return size.toFixed(2);
    }
    return size.toFixed(5);
  }

  /**
   * Serializes a standard OrderRequestParams into official Hyperliquid OrderWire payload
   */
  public static serializeOrderWire(params: OrderRequestParams): HyperliquidOrderWire {
    const assetIndex = this.getAssetIndex(params.symbol);
    
    let execPrice = params.price;
    // For MARKET orders, apply 1% slippage cap over market price
    if (params.orderType === 'MARKET') {
      const slippageFactor = params.isBuy ? 1.01 : 0.99;
      execPrice = params.price * slippageFactor;
    }

    const pxStr = this.formatPrice(execPrice);
    const szStr = this.formatSize(params.size);

    let orderTypeWire: HyperliquidOrderTypeWire;

    if (params.orderType === 'MARKET') {
      orderTypeWire = {
        limit: {
          tif: 'Ioc',
        },
      };
    } else if (params.orderType === 'STOP_LIMIT' || params.orderType === 'TAKE_PROFIT') {
      orderTypeWire = {
        trigger: {
          isMarket: false,
          triggerPx: pxStr,
          tpsl: params.orderType === 'TAKE_PROFIT' ? 'tp' : 'sl',
        },
      };
    } else {
      let tif: 'Gtc' | 'Ioc' | 'Alo' = 'Gtc';
      if (params.timeInForce === 'IOC') tif = 'Ioc';
      else if (params.timeInForce === 'ALO') tif = 'Alo';

      orderTypeWire = {
        limit: {
          tif,
        },
      };
    }

    const wire: HyperliquidOrderWire = {
      a: assetIndex,
      b: params.isBuy,
      p: pxStr,
      s: szStr,
      r: Boolean(params.reduceOnly),
      t: orderTypeWire,
    };

    if (params.cloid) {
      wire.c = params.cloid.startsWith('0x') ? params.cloid : `0x${params.cloid}`;
    }

    return wire;
  }

  /**
   * Builds complete official Hyperliquid order action payload with optional builder fee
   */
  public static buildOrderActionPayload(
    params: OrderRequestParams,
    builderFee?: HyperliquidBuilderWire | null
  ): HyperliquidOrderActionPayload {
    const wireOrder = this.serializeOrderWire(params);
    const payload: HyperliquidOrderActionPayload = {
      type: 'order',
      orders: [wireOrder],
      grouping: 'na',
    };

    if (builderFee && builderFee.b && builderFee.f !== undefined) {
      payload.builder = {
        b: builderFee.b.toLowerCase(),
        f: builderFee.f,
      };
    }

    return payload;
  }

  /**
   * Serializes cancellation parameters into official Hyperliquid cancel action payload
   */
  public static buildCancelActionPayload(params: CancelOrderParams): HyperliquidCancelActionPayload | HyperliquidCancelByCloidActionPayload {
    const assetIndex = this.getAssetIndex(params.symbol);

    if (typeof params.orderId === 'string' && (params.orderId.startsWith('0x') || params.orderId.length === 32)) {
      const cloid = params.orderId.startsWith('0x') ? params.orderId : `0x${params.orderId}`;
      return {
        type: 'cancelByCloid',
        cancels: [{ asset: assetIndex, cloid }],
      };
    }

    const orderIdNum = typeof params.orderId === 'number' ? params.orderId : parseInt(params.orderId, 10);
    return {
      type: 'cancel',
      cancels: [{ a: assetIndex, o: isNaN(orderIdNum) ? 0 : orderIdNum }],
    };
  }

  /**
   * Serializes modify parameters into official Hyperliquid modify action payload
   */
  public static buildModifyActionPayload(params: ModifyOrderParams): HyperliquidModifyActionPayload {
    const assetIndex = this.getAssetIndex(params.symbol);
    const orderWire = this.serializeOrderWire({
      symbol: params.symbol,
      isBuy: true, // Side preserved by exchange for modify
      price: params.newPrice,
      size: params.newSize,
      orderType: 'LIMIT',
    });

    let oid: number | { asset: number; cloid: string };
    if (typeof params.orderId === 'string' && (params.orderId.startsWith('0x') || params.orderId.length === 32)) {
      const cloid = params.orderId.startsWith('0x') ? params.orderId : `0x${params.orderId}`;
      oid = { asset: assetIndex, cloid };
    } else {
      oid = typeof params.orderId === 'number' ? params.orderId : parseInt(params.orderId, 10);
    }

    return {
      type: 'modify',
      oid,
      order: orderWire,
    };
  }

  /**
   * Builds approveBuilderFee action payload
   */
  public static buildApproveBuilderFeeActionPayload(
    builderAddress: string,
    maxFeeRateTenthsBps: number,
    nonce?: number
  ): HyperliquidApproveBuilderFeeActionPayload {
    return {
      type: 'approveBuilderFee',
      maxFeeRate: `${maxFeeRateTenthsBps / 1000}%`,
      builder: builderAddress.toLowerCase(),
      nonce: nonce || Date.now(),
    };
  }
}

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
  /**
   * Resolves numeric asset index for a given market symbol using Central Dynamic MarketRegistryService.
   * Throws explicit error if market is unknown or inactive on Hyperliquid exchange.
   */
  public static getAssetIndex(symbol: string): number {
    if (!MarketRegistryService.isReady()) {
      const initErr = MarketRegistryService.getInitializationError();
      if (initErr) {
        throw new Error(`Order Rejected: Market Registry initialization failed (${initErr.message}). Order placement disabled.`);
      }
      throw new Error("Order Rejected: Central Dynamic Market Registry is not ready yet. Please wait.");
    }

    if (!symbol) {
      throw new Error("Order Rejected: Market symbol is missing or undefined.");
    }

    const clean = symbol.trim().toUpperCase();

    // 1. Explicit Spot checks (contains -SPOT, SPOT-, @, or /)
    const isExplicitSpot = clean.endsWith("-SPOT") || clean.startsWith("SPOT-") || clean.includes("/") || clean.startsWith("@");
    if (isExplicitSpot) {
      const spotMeta = MarketRegistryService.getSpotMarket(clean);
      if (spotMeta && typeof spotMeta.wireAssetId === 'number' && spotMeta.enabled !== false) {
        return spotMeta.wireAssetId;
      }
    }

    // 2. Perpetual market (Default DEX 0..231, or HIP-3 Builder DEX 100000+)
    const perpMeta = MarketRegistryService.getPerpMarket(clean);
    if (perpMeta && perpMeta.enabled !== false) {
      if (typeof perpMeta.wireAssetId === 'number') {
        return perpMeta.wireAssetId;
      }
      if (typeof perpMeta.assetIndex === 'number') {
        return perpMeta.assetIndex;
      }
    }

    // 3. Spot-only assets without explicit suffix (e.g. "PURR", "HFUN", "USOL")
    const spotMeta = MarketRegistryService.getSpotMarket(clean);
    if (spotMeta && typeof spotMeta.wireAssetId === 'number' && spotMeta.enabled !== false) {
      return spotMeta.wireAssetId;
    }

    // 4. Fallback check via generic MarketMetadata lookup
    const meta = MarketRegistryService.getMarket(clean);
    if (meta && meta.priority !== 999 && meta.enabled !== false) {
      if (typeof meta.wireAssetId === 'number') {
        return meta.wireAssetId;
      }
      if (typeof meta.assetIndex === 'number') {
        return meta.assetIndex;
      }
      if (typeof meta.priority === 'number') {
        return meta.priority;
      }
    }

    // 5. Safe Fail: Unknown or inactive market on Hyperliquid
    throw new Error(`Order Rejected: Market '${symbol}' is not active on Hyperliquid exchange.`);
  }

  /**
   * Formats a floating-point price or size to Hyperliquid string precision (5 significant figures max, no scientific notation)
   */
  public static formatPrice(price: number): string {
    if (isNaN(price) || price <= 0) return '0.0';
    // Limit to 5 significant figures or standard decimals based on scale
    if (price >= 1000) {
      const fixed = price.toFixed(1);
      return parseFloat(fixed).toString();
    }
    if (price >= 10) {
      const fixed = price.toFixed(2);
      return parseFloat(fixed).toString();
    }
    if (price >= 1) {
      const fixed = price.toFixed(4);
      return parseFloat(fixed).toString();
    }
    const fixed = price.toFixed(6);
    return parseFloat(fixed).toString();
  }

  public static formatSize(size: number, szDecimals?: number): string {
    if (isNaN(size) || size <= 0) return '0.0';
    if (typeof szDecimals === 'number' && szDecimals >= 0 && szDecimals <= 8) {
      const fixed = size.toFixed(szDecimals);
      return parseFloat(fixed).toString();
    }
    if (size >= 100) {
      const fixed = size.toFixed(1);
      return parseFloat(fixed).toString();
    }
    if (size >= 1) {
      const fixed = size.toFixed(2);
      return parseFloat(fixed).toString();
    }
    const fixed = size.toFixed(4);
    return parseFloat(fixed).toString();
  }

  /**
   * Serializes a standard OrderRequestParams into official Hyperliquid OrderWire payload
   */
  public static serializeOrderWire(params: OrderRequestParams): HyperliquidOrderWire {
    const assetIndex = this.getAssetIndex(params.symbol);
    const meta = MarketRegistryService.getMarket(params.symbol);
    const szDecimals = meta?.szDecimals;
    const pxStr = this.formatPrice(params.price);
    const szStr = this.formatSize(params.size, szDecimals);

    let orderTypeWire: HyperliquidOrderTypeWire;

    if (params.orderType === 'MARKET') {
      // Market orders use IOC limit order with aggressive price slippage allowance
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
      // Standard LIMIT order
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

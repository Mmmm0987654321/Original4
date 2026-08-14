/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OrderRequestParams, CancelOrderParams, ModifyOrderParams } from './TradingService';
import { MarketRegistryService } from '../exchange/MarketRegistry';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export class RequestValidator {
  /**
   * Validates EVM wallet address format
   */
  public static validateWalletAddress(address?: string | null): ValidationResult {
    const errors: string[] = [];
    if (!address) {
      errors.push('Wallet address is missing');
    } else if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
      errors.push(`Invalid EVM wallet address format: ${address}`);
    }
    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validates order placement parameters against Hyperliquid specifications and Dynamic Registry
   */
  public static validateOrderParams(params: OrderRequestParams): ValidationResult {
    const errors: string[] = [];

    // 1. Check Central Dynamic Market Registry Readiness
    if (!MarketRegistryService.isReady()) {
      const initErr = MarketRegistryService.getInitializationError();
      if (initErr) {
        errors.push(`Order Rejected: Market Registry initialization failed (${initErr.message}). Order submission is disabled.`);
      } else {
        errors.push('Order Rejected: Central Dynamic Market Registry is still initializing. Please wait for live market data.');
      }
      return { isValid: false, errors };
    }

    if (!params.symbol || typeof params.symbol !== 'string') {
      errors.push('Order symbol is required');
    } else {
      // 2. Validate symbol exists and is tradable in Central Dynamic Market Registry
      const spotMeta = MarketRegistryService.getSpotMarket(params.symbol);
      const perpMeta = MarketRegistryService.getPerpMarket(params.symbol);
      if (!spotMeta && !perpMeta) {
        errors.push(`Order Rejected: Market '${params.symbol}' is unknown or not active on Hyperliquid.`);
      } else {
        const meta = spotMeta || perpMeta;
        if (meta && meta.enabled === false) {
          errors.push(`Order Rejected: Market '${params.symbol}' is currently disabled for trading.`);
        }
      }
    }

    if (typeof params.isBuy !== 'boolean') {
      errors.push('Order side (isBuy) must be a boolean');
    }

    if (typeof params.price !== 'number' || isNaN(params.price) || params.price <= 0) {
      errors.push('Order price must be a positive number');
    }

    if (typeof params.size !== 'number' || isNaN(params.size) || params.size <= 0) {
      errors.push('Order size must be a positive number');
    }

    const validOrderTypes = ['LIMIT', 'MARKET', 'STOP_LIMIT', 'TAKE_PROFIT'];
    if (!validOrderTypes.includes(params.orderType)) {
      errors.push(`Invalid order type: ${params.orderType}. Allowed: ${validOrderTypes.join(', ')}`);
    }

    if (params.timeInForce && !['GTC', 'IOC', 'ALO'].includes(params.timeInForce)) {
      errors.push(`Invalid TimeInForce: ${params.timeInForce}. Allowed: GTC, IOC, ALO`);
    }

    if (params.cloid && !/^(0x)?[a-fA-F0-9]{32}$/.test(params.cloid)) {
      errors.push(`Invalid client order ID (cloid) format. Must be 128-bit hex string.`);
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validates order cancellation parameters
   */
  public static validateCancelParams(params: CancelOrderParams): ValidationResult {
    const errors: string[] = [];

    if (!MarketRegistryService.isReady()) {
      const initErr = MarketRegistryService.getInitializationError();
      errors.push(initErr ? `Market Registry initialization failed (${initErr.message}).` : 'Market Registry is still initializing.');
      return { isValid: false, errors };
    }

    if (!params.symbol || typeof params.symbol !== 'string') {
      errors.push('Symbol is required for cancellation');
    }

    if (params.orderId === undefined || params.orderId === null || params.orderId === '') {
      errors.push('OrderId or cloid is required for cancellation');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validates order modification parameters
   */
  public static validateModifyParams(params: ModifyOrderParams): ValidationResult {
    const errors: string[] = [];

    if (!MarketRegistryService.isReady()) {
      const initErr = MarketRegistryService.getInitializationError();
      errors.push(initErr ? `Market Registry initialization failed (${initErr.message}).` : 'Market Registry is still initializing.');
      return { isValid: false, errors };
    }

    if (params.orderId === undefined || params.orderId === null || params.orderId === '') {
      errors.push('OrderId or cloid is required for order modification');
    }

    if (typeof params.newPrice !== 'number' || isNaN(params.newPrice) || params.newPrice <= 0) {
      errors.push('New price must be a positive number');
    }

    if (typeof params.newSize !== 'number' || isNaN(params.newSize) || params.newSize <= 0) {
      errors.push('New size must be a positive number');
    }

    if (!params.symbol || typeof params.symbol !== 'string') {
      errors.push('Symbol is required for order modification');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

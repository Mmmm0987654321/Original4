/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OrderRequestParams, CancelOrderParams, ModifyOrderParams } from './TradingService';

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
   * Validates order placement parameters against Hyperliquid specifications
   */
  public static validateOrderParams(params: OrderRequestParams): ValidationResult {
    const errors: string[] = [];

    if (!params.symbol || typeof params.symbol !== 'string') {
      errors.push('Order symbol is required');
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

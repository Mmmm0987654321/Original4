/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConfigService, configService } from './ConfigService';
import { BuilderService, builderService } from './BuilderService';
import { SigningService, signingService, SigningResult } from './SigningService';
import { RequestValidator } from './RequestValidator';
import { OrderSerializer, HyperliquidOrderActionPayload } from './OrderSerializer';
import { ResponseParser, ParsedBalance, ParsedPosition, ParsedOpenOrder, ParsedFill } from './ResponseParser';
import { ErrorParser, BackendErrorDetails } from './ErrorParser';

export interface OrderRequestParams {
  symbol: string;
  isBuy: boolean;
  price: number;
  size: number;
  orderType: 'LIMIT' | 'MARKET' | 'STOP_LIMIT' | 'TAKE_PROFIT';
  reduceOnly?: boolean;
  timeInForce?: 'GTC' | 'IOC' | 'ALO';
  cloid?: string;
}

export interface CancelOrderParams {
  symbol: string;
  orderId: number | string;
}

export interface ModifyOrderParams {
  orderId: number | string;
  newPrice: number;
  newSize: number;
  symbol: string;
}

export interface TradingServiceResponse<T = any> {
  status: 'SUCCESS' | 'DRY_RUN' | 'ERROR';
  code: string;
  message: string;
  data?: T;
  error?: BackendErrorDetails;
}

export class TradingService {
  private static instance: TradingService | null = null;
  private configService: ConfigService;
  private builderService: BuilderService;
  private signingService: SigningService;
  private activeWalletAddress: string | null = null;
  private initialized = false;

  private constructor() {
    this.configService = configService;
    this.builderService = builderService;
    this.signingService = signingService;
  }

  public static getInstance(): TradingService {
    if (!TradingService.instance) {
      TradingService.instance = new TradingService();
    }
    return TradingService.instance;
  }

  /**
   * Initializes the Trading Service backend layer
   */
  public async initialize(): Promise<TradingServiceResponse> {
    this.initialized = true;
    return {
      status: 'SUCCESS',
      code: 'INITIALIZED',
      message: 'TradingService backend initialized and connected to Hyperliquid API layer.',
      data: {
        environment: this.configService.getNetworkConfig().environment,
        apiUrl: this.configService.getNetworkConfig().apiUrl,
        builderConfigured: this.builderService.isBuilderConfigured(),
      },
    };
  }

  /**
   * Authenticates or sets active trading wallet session
   */
  public async authenticate(walletAddress?: string): Promise<TradingServiceResponse> {
    if (walletAddress) {
      const validation = RequestValidator.validateWalletAddress(walletAddress);
      if (!validation.isValid) {
        return {
          status: 'ERROR',
          code: 'INVALID_WALLET_ADDRESS',
          message: validation.errors.join('; '),
        };
      }
      this.activeWalletAddress = walletAddress;
    }

    return {
      status: 'SUCCESS',
      code: 'AUTHENTICATED',
      message: this.activeWalletAddress
        ? `Trading session authenticated for wallet ${this.activeWalletAddress}.`
        : 'Trading session initialized in dry-run mode.',
      data: {
        walletAddress: this.activeWalletAddress,
        isDryRun: !this.activeWalletAddress,
      },
    };
  }

  /**
   * Helper to execute Hyperliquid POST /info requests with retry & timeout
   */
  private async postInfoRequest(payload: Record<string, any>): Promise<any> {
    const apiUrl = this.configService.getNetworkConfig().apiUrl;

    return ErrorParser.executeWithRetry(async (signal) => {
      const res = await fetch(`${apiUrl}/info`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal,
      });

      if (!res.ok) {
        throw { status: res.status, message: `Hyperliquid /info HTTP error: ${res.statusText}` };
      }

      return await res.json();
    });
  }

  /**
   * Transmits signed action payload to Hyperliquid Mainnet /exchange endpoint
   */
  public async transmitExchangeAction(
    actionPayload: any,
    signature: { r: string; s: string; v: number },
    nonce: number,
    vaultAddress?: string | null
  ): Promise<TradingServiceResponse> {
    try {
      const payload = this.signingService.formatExchangeRequestPayload(
        actionPayload,
        signature,
        nonce,
        vaultAddress
      );

      const res = await fetch('/api/hyperliquid/exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || (data && data.status === 'err') || (data && data.error)) {
        let errorMsg = 'Exchange transaction rejected by Hyperliquid Mainnet node.';
        if (data) {
          if (typeof data.response === 'string') errorMsg = data.response;
          else if (data.response?.data?.statuses?.[0]?.error) errorMsg = data.response.data.statuses[0].error;
          else if (typeof data.error === 'string') errorMsg = data.error;
          else if (typeof data.message === 'string') errorMsg = data.message;
        }
        return {
          status: 'ERROR',
          code: 'EXCHANGE_TRANSACTION_FAILED',
          message: errorMsg,
          data,
        };
      }

      const parsedRes = ResponseParser.parseExchangeResponse(data);
      if (!parsedRes.success) {
        return {
          status: 'ERROR',
          code: 'ORDER_REJECTED',
          message: parsedRes.error || 'Exchange rejected the order.',
          data,
        };
      }

      return {
        status: 'SUCCESS',
        code: 'TRANSACTION_EXECUTED',
        message: 'Transaction successfully executed on Hyperliquid Mainnet.',
        data: {
          orderId: parsedRes.orderId,
          raw: data,
        },
      };
    } catch (err: any) {
      const parsedErr = ErrorParser.parse(err);
      return {
        status: 'ERROR',
        code: parsedErr.code,
        message: parsedErr.message,
        error: parsedErr,
      };
    }
  }

  /**
   * Runs in Dry Run Mode if wallet is not connected.
   */
  public async placeOrder(params: OrderRequestParams): Promise<TradingServiceResponse> {
    // 1. Validate parameters
    const val = RequestValidator.validateOrderParams(params);
    if (!val.isValid) {
      return {
        status: 'ERROR',
        code: 'VALIDATION_FAILED',
        message: val.errors.join('; '),
      };
    }

    // 2. Build official wire order payload
    const builderPayload = this.builderService.getBuilderPayload();
    const actionPayload = OrderSerializer.buildOrderActionPayload(params, builderPayload);

    // 3. Build unsigned EIP-712 payload
    const unsignedResult = this.signingService.buildOrderUnsignedPayload(actionPayload);

    // 4. Dry Run check (wallet not connected or signature not executed)
    if (!this.activeWalletAddress) {
      return {
        status: 'DRY_RUN',
        code: 'DRY_RUN_ORDER_GENERATED',
        message: 'Dry Run Mode: Order action payload & EIP-712 typed data generated successfully without sending transaction.',
        data: {
          symbol: params.symbol,
          actionPayload,
          unsignedPayload: unsignedResult.unsignedPayload,
          isDryRun: true,
        },
      };
    }

    // Direct exchange send is ready once wallet signature is supplied
    return {
      status: 'DRY_RUN',
      code: 'AWAITING_WALLET_SIGNATURE',
      message: 'Order payload ready for EVM wallet signature.',
      data: {
        symbol: params.symbol,
        actionPayload,
        unsignedPayload: unsignedResult.unsignedPayload,
      },
    };
  }

  /**
   * Cancels an existing order.
   * Runs in Dry Run Mode if wallet is not connected.
   */
  public async cancelOrder(params: CancelOrderParams): Promise<TradingServiceResponse> {
    const val = RequestValidator.validateCancelParams(params);
    if (!val.isValid) {
      return {
        status: 'ERROR',
        code: 'VALIDATION_FAILED',
        message: val.errors.join('; '),
      };
    }

    const cancelAction = OrderSerializer.buildCancelActionPayload(params);
    const unsignedResult = this.signingService.buildCancelUnsignedPayload(cancelAction);

    return {
      status: 'DRY_RUN',
      code: 'DRY_RUN_CANCEL_GENERATED',
      message: 'Dry Run Mode: Cancel action payload generated successfully.',
      data: {
        symbol: params.symbol,
        cancelAction,
        unsignedPayload: unsignedResult.unsignedPayload,
        isDryRun: !this.activeWalletAddress,
      },
    };
  }

  /**
   * Modifies an existing open order.
   * Runs in Dry Run Mode if wallet is not connected.
   */
  public async modifyOrder(params: ModifyOrderParams): Promise<TradingServiceResponse> {
    const val = RequestValidator.validateModifyParams(params);
    if (!val.isValid) {
      return {
        status: 'ERROR',
        code: 'VALIDATION_FAILED',
        message: val.errors.join('; '),
      };
    }

    const modifyAction = OrderSerializer.buildModifyActionPayload(params);
    const unsignedResult = this.signingService.buildModifyUnsignedPayload(modifyAction);

    return {
      status: 'DRY_RUN',
      code: 'DRY_RUN_MODIFY_GENERATED',
      message: 'Dry Run Mode: Modify action payload generated successfully.',
      data: {
        symbol: params.symbol,
        modifyAction,
        unsignedPayload: unsignedResult.unsignedPayload,
        isDryRun: !this.activeWalletAddress,
      },
    };
  }

  /**
   * Fetches active user positions from Hyperliquid
   */
  public async fetchPositions(userAddress?: string): Promise<TradingServiceResponse<ParsedPosition[]>> {
    const targetAddress = userAddress || this.activeWalletAddress;
    if (!targetAddress) {
      return {
        status: 'DRY_RUN',
        code: 'NO_WALLET_CONNECTED',
        message: 'No wallet connected. Returning empty position list.',
        data: [],
      };
    }

    try {
      const rawData = await this.postInfoRequest({
        type: 'clearinghouseState',
        user: targetAddress,
      });

      const parsed = ResponseParser.parseClearinghouseState(rawData);

      return {
        status: 'SUCCESS',
        code: 'POSITIONS_FETCHED',
        message: `Fetched ${parsed.positions.length} active positions for ${targetAddress}.`,
        data: parsed.positions,
      };
    } catch (err) {
      const parsedErr = ErrorParser.parse(err);
      return {
        status: 'ERROR',
        code: parsedErr.code,
        message: parsedErr.message,
        error: parsedErr,
        data: [],
      };
    }
  }

  /**
   * Fetches open orders from Hyperliquid
   */
  public async fetchOpenOrders(userAddress?: string): Promise<TradingServiceResponse<ParsedOpenOrder[]>> {
    const targetAddress = userAddress || this.activeWalletAddress;
    if (!targetAddress) {
      return {
        status: 'DRY_RUN',
        code: 'NO_WALLET_CONNECTED',
        message: 'No wallet connected. Returning empty open order list.',
        data: [],
      };
    }

    try {
      const rawData = await this.postInfoRequest({
        type: 'openOrders',
        user: targetAddress,
      });

      const openOrders = ResponseParser.parseOpenOrders(rawData);

      return {
        status: 'SUCCESS',
        code: 'OPEN_ORDERS_FETCHED',
        message: `Fetched ${openOrders.length} open orders for ${targetAddress}.`,
        data: openOrders,
      };
    } catch (err) {
      const parsedErr = ErrorParser.parse(err);
      return {
        status: 'ERROR',
        code: parsedErr.code,
        message: parsedErr.message,
        error: parsedErr,
        data: [],
      };
    }
  }

  /**
   * Fetches user account balances and margin state from Hyperliquid
   */
  public async fetchBalances(userAddress?: string): Promise<TradingServiceResponse<ParsedBalance>> {
    const targetAddress = userAddress || this.activeWalletAddress;
    if (!targetAddress) {
      return {
        status: 'DRY_RUN',
        code: 'NO_WALLET_CONNECTED',
        message: 'No wallet connected. Returning default zero balance.',
        data: {
          totalEquity: 0,
          accountValue: 0,
          withdrawable: 0,
          freeCollateral: 0,
          marginUsed: 0,
          cumLedgerPnl: 0,
        },
      };
    }

    try {
      const [perpData, spotData] = await Promise.all([
        this.postInfoRequest({ type: 'clearinghouseState', user: targetAddress }).catch(() => null),
        this.postInfoRequest({ type: 'spotClearinghouseState', user: targetAddress }).catch(() => null),
      ]);

      const parsed = ResponseParser.parseClearinghouseState(perpData);
      
      let spotUsdc = 0;
      if (spotData && Array.isArray(spotData.balances)) {
        spotData.balances.forEach((b: any) => {
          if (b.coin === 'USDC' || b.coin === 'USDT') {
            spotUsdc += parseFloat(b.total || '0');
          }
        });
      }

      const combinedBalance: ParsedBalance = {
        ...parsed.balance,
        totalEquity: parsed.balance.totalEquity + spotUsdc,
        accountValue: parsed.balance.accountValue + spotUsdc,
        withdrawable: parsed.balance.withdrawable + spotUsdc,
        freeCollateral: parsed.balance.freeCollateral + spotUsdc,
      };

      return {
        status: 'SUCCESS',
        code: 'BALANCES_FETCHED',
        message: `Fetched combined Perp & Spot account balance for ${targetAddress}.`,
        data: combinedBalance,
      };
    } catch (err) {
      const parsedErr = ErrorParser.parse(err);
      return {
        status: 'ERROR',
        code: parsedErr.code,
        message: parsedErr.message,
        error: parsedErr,
        data: {
          totalEquity: 0,
          accountValue: 0,
          withdrawable: 0,
          freeCollateral: 0,
          marginUsed: 0,
          cumLedgerPnl: 0,
        },
      };
    }
  }

  /**
   * Fetches historical fills and trade history from Hyperliquid
   */
  public async fetchHistory(userAddress?: string): Promise<TradingServiceResponse<ParsedFill[]>> {
    const targetAddress = userAddress || this.activeWalletAddress;
    if (!targetAddress) {
      return {
        status: 'DRY_RUN',
        code: 'NO_WALLET_CONNECTED',
        message: 'No wallet connected. Returning empty trade history.',
        data: [],
      };
    }

    try {
      const rawData = await this.postInfoRequest({
        type: 'userFills',
        user: targetAddress,
      });

      const fills = ResponseParser.parseUserFills(rawData);

      return {
        status: 'SUCCESS',
        code: 'HISTORY_FETCHED',
        message: `Fetched ${fills.length} historical trade fills for ${targetAddress}.`,
        data: fills,
      };
    } catch (err) {
      const parsedErr = ErrorParser.parse(err);
      return {
        status: 'ERROR',
        code: parsedErr.code,
        message: parsedErr.message,
        error: parsedErr,
        data: [],
      };
    }
  }
}

export const tradingService = TradingService.getInstance();

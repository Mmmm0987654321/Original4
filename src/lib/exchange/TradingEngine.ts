/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Position, OpenOrder, TradeHistoryItem, TokenMetadata } from "../../types";
import { PortfolioManager } from "./PortfolioManager";
import { OrderManager } from "./OrderManager";
import { PositionManager } from "./PositionManager";
import { TradeHistoryManager } from "./TradeHistoryManager";
import { MarketDataManager } from "./MarketDataManager";
import { NotificationManager } from "./NotificationManager";
import { ExchangeAdapter } from "./ExchangeAdapter";
import { APILayer } from "./APILayer";
import { StorageAdapter } from "./StorageAdapter";
import { MarketRegistryService } from "./MarketRegistry";
import { formatPrice, formatSize } from "@nktkas/hyperliquid/utils";
import { hyperliquidExchangeClient } from "./HyperliquidExchangeClient";
import { builderService } from "../backend/BuilderService";
import { hyperliquidService } from "../hyperliquidService";

export interface TradingEngineState {
  balanceUSDC: number;
  positions: Position[];
  openOrders: OpenOrder[];
  tradeHistory: TradeHistoryItem[];
  orderHistory?: OpenOrder[];
  tokenBalances?: Record<string, number>;
}

export class ModularTradingEngine {
  private subscribers: Set<(state: TradingEngineState) => void> = new Set();
  private tradeHistory: TradeHistoryItem[] = [];

  constructor() {
    this.tradeHistory = [];

    if (typeof window !== "undefined") {
      localStorage.removeItem(
        "exchange_trade_history"
      );
    }
    if (typeof window !== "undefined") {
      window.addEventListener("trust-shield-mode-changed", () => {
        this.tradeHistory = [];
        TradeHistoryManager.clearAll();

        if (typeof window !== "undefined") {
          localStorage.removeItem(
            "exchange_trade_history"
          );
        }
        this.notifySubscribers();
      });
    }
    
    // Subscribe to managers to push live updates to UI subscribers
    PortfolioManager.subscribe(() => this.notifySubscribers());
    OrderManager.subscribe(() => this.notifySubscribers());
    PositionManager.subscribe(() => this.notifySubscribers());
    TradeHistoryManager.subscribe(
      () =>
        this.notifySubscribers()
    );
    MarketDataManager.subscribePrices(() => {
      this.notifySubscribers();
    });
  }

  private cleanExpiredHistory() {
    this.tradeHistory = [];
  }

  private loadTradeHistory() {
    this.tradeHistory = [];

    if (
      typeof localStorage !==
      "undefined"
    ) {
      localStorage.removeItem(
        "exchange_trade_history"
      );
    }
  }

  private saveTradeHistory() {
    if (
      typeof localStorage !==
      "undefined"
    ) {
      localStorage.removeItem(
        "exchange_trade_history"
      );
    }
  }

  public clearHistory() {
    this.tradeHistory = [];
    TradeHistoryManager.clearAll();
    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_trade_history");
      localStorage.removeItem("exchange_funding_history");
      localStorage.removeItem("exchange_twap_history");
    }
  }

  private notifySubscribers() {
    const state = this.getState();
    this.subscribers.forEach((cb) => cb(state));
  }

  public subscribe(callback: (state: TradingEngineState) => void): () => void {
    this.subscribers.add(callback);
    callback(this.getState());
    return () => {
      this.subscribers.delete(callback);
    };
  }

  public getState(): TradingEngineState {
    const balances = PortfolioManager.getBalances();
    return {
      balanceUSDC: balances.balanceUSDC,
      positions: PositionManager.getPositions(),
      openOrders: OrderManager.getOpenOrders(),
      orderHistory: OrderManager.getOrderHistory(),
      tradeHistory:
        TradeHistoryManager
          .getTradeHistory(),
      tokenBalances: balances.tokenBalances,
    };
  }

  public clearAccountState(): void {
    PortfolioManager.setRealOnChainBalances(
      0,
      0,
      {},
      "UNIFIED"
    );

    PositionManager.clearAll();
    OrderManager.clearAll();
    TradeHistoryManager.clearAll();

    this.tradeHistory = [];

    if (typeof window !== "undefined") {
      localStorage.removeItem(
        "exchange_trade_history"
      );
      localStorage.removeItem(
        "exchange_positions"
      );
      localStorage.removeItem(
        "exchange_open_orders"
      );
      localStorage.removeItem(
        "exchange_order_history"
      );
    }

    this.notifySubscribers();
  }

  public getAvailableBalance(): number {
    const positions = PositionManager.getPositions();
    const reservedMargin = positions.reduce((sum, pos) => sum + pos.margin, 0);
    return PortfolioManager.getAvailableBalance(reservedMargin);
  }

  public getPortfolioValue(tokens: TokenMetadata[]): number {
    const positions = PositionManager.getPositions();
    const unrealizedPnl = positions.reduce((sum, pos) => sum + pos.unrealizedPnl, 0);
    return PortfolioManager.getPortfolioValue(tokens, unrealizedPnl);
  }

  public async placeOrder(params: {
    symbol: string;
    side: "BUY" | "SELL";
    size: number;
    price: number;
    isSpot: boolean;
    reduceOnly: boolean;
    leverage?: number;
    marginMode?:
      "CROSS" | "ISOLATED";
    stopPrice?: number;
    tpPrice?: number;
    slPrice?: number;
    orderType?: string;
    timeInForce?: "GTC" | "IOC" | "ALO" | "FOK";
  }): Promise<{ status: "success" | "error"; message: string; orderId?: string }> {
    if (!MarketRegistryService.isReady()) {
      const initErr = MarketRegistryService.getInitializationError();

      if (initErr) {
        return {
          status: "error",
          message: `Order Rejected: Market Registry initialization failed (${initErr.message}). Order submission is disabled.`,
        };
      }

      return {
        status: "error",
        message: "Order Rejected: Central Dynamic Market Registry is still initializing. Please wait.",
      };
    }

    const normalizedOrderType =
      (params.orderType || "LIMIT").toUpperCase();

    if (
      normalizedOrderType !==
        "LIMIT" &&
      normalizedOrderType !==
        "MARKET"
    ) {
      return {
        status: "error",
        message:
          "Order Rejected: Real execution is currently enabled only for LIMIT and MARKET orders. STOP/TP-SL remain disabled pending a later audited step.",
      };
    }

    if (params.timeInForce === "FOK") {
      return {
        status: "error",
        message:
          "Order Rejected: FOK time-in-force is not supported for Hyperliquid execution. Use GTC, IOC, or Post Only (ALO).",
      };
    }

    if (
      !Number.isFinite(params.price) ||
      params.price <= 0 ||
      !Number.isFinite(params.size) ||
      params.size <= 0
    ) {
      return {
        status: "error",
        message: "Order Rejected: Price and size must both be greater than zero.",
      };
    }

    try {
      const converter =
        await hyperliquidExchangeClient.getSymbolConverter();

      let lookupSymbol = params.symbol;
      if (params.isSpot) {
        const spotMeta = MarketRegistryService.getMarket(params.symbol);
        if (spotMeta) {
          const spotRecord = spotMeta as any;
          if (spotRecord.pairName && converter.getAssetId(spotRecord.pairName) !== undefined) {
            lookupSymbol = spotRecord.pairName;
          } else if (spotRecord.baseToken && converter.getAssetId(`${spotRecord.baseToken}/USDC`) !== undefined) {
            lookupSymbol = `${spotRecord.baseToken}/USDC`;
          }
        } else if (!lookupSymbol.includes("/")) {
          const clean = lookupSymbol.replace(/-SPOT$/i, "").replace(/-USDC$/i, "");
          if (converter.getAssetId(`${clean}/USDC`) !== undefined) {
            lookupSymbol = `${clean}/USDC`;
          }
        }
      }

      const assetId =
        converter.getAssetId(lookupSymbol);

      const szDecimals =
        converter.getSzDecimals(lookupSymbol);

      if (
        typeof assetId !== "number" ||
        Number.isNaN(assetId)
      ) {
        return {
          status: "error",
          message:
            `Asset ID could not be resolved for symbol ${params.symbol}.`,
        };
      }

      if (
        params.isSpot &&
        (
          assetId < 10000 ||
          assetId >= 100000
        )
      ) {
        return {
          status: "error",
          message:
            `Spot order rejected: ${lookupSymbol} did not resolve to a valid Hyperliquid Spot asset ID.`,
        };
      }

      if (
        typeof szDecimals !== "number" ||
        Number.isNaN(szDecimals) ||
        szDecimals < 0
      ) {
        return {
          status: "error",
          message: `Order Rejected: Hyperliquid SDK could not resolve size decimals for '${params.symbol}'.`,
        };
      }

      const formattedPrice =
        formatPrice(
          params.price,
          szDecimals,
          params.isSpot ? "spot" : "perp"
        );

      const formattedSize =
        formatSize(
          params.size,
          szDecimals
        );

      if (
        Number(formattedPrice) <= 0 ||
        Number(formattedSize) <= 0
      ) {
        return {
          status: "error",
          message: "Order Rejected: Hyperliquid formatted price or size is zero/invalid.",
        };
      }

      const tif =
        params.timeInForce === "IOC"
          ? "Ioc"
          : params.timeInForce === "ALO"
            ? "Alo"
            : "Gtc";

      let executionPrice =
        formattedPrice;

      let executionTif:
        "Gtc" | "Ioc" | "Alo" =
        tif;

      const exchangeClient =
        await hyperliquidExchangeClient.getExchangeClient();

      const builder =
        builderService.getBuilderPayload();

      if (!builder) {
        return {
          status: "error",
          message:
            "Order Rejected: Builder configuration is unavailable or invalid.",
        };
      }

      const maximumAllowedBuilderFee =
        params.isSpot ? 1000 : 100;

      if (
        !Number.isInteger(builder.f) ||
        builder.f < 0 ||
        builder.f > maximumAllowedBuilderFee
      ) {
        return {
          status: "error",
          message:
            `Order Rejected: Configured builder fee ${builder.f} tenths-bps is invalid for this market.`,
        };
      }

      const boundAddress =
        hyperliquidExchangeClient.getBoundAddress();

      if (
        !boundAddress ||
        !/^0x[a-f0-9]{40}$/.test(boundAddress)
      ) {
        return {
          status: "error",
          message:
            "Order Rejected: Active signing wallet could not be resolved.",
        };
      }

      const builderAddress =
        builder.b.toLowerCase() as `0x${string}`;

      const userAddress =
        boundAddress.toLowerCase() as `0x${string}`;

      const infoClient =
        hyperliquidExchangeClient.getInfoClient();

      const approvedBuilderFee =
        await infoClient.maxBuilderFee({
          user: userAddress,
          builder: builderAddress,
        });

      if (approvedBuilderFee < builder.f) {
        return {
          status: "error",
          message:
            `Order Rejected: Builder fee approval is insufficient. Hyperliquid reports ${approvedBuilderFee} tenths-bps approved; ${builder.f} required.`,
        };
      }

      if (
        normalizedOrderType ===
        "MARKET"
      ) {
        const executionMarketMeta =
          MarketRegistryService
            .getMarket(
              params.symbol
            ) as any;

        if (
          !executionMarketMeta ||
          executionMarketMeta
            .enabled === false
        ) {
          return {
            status: "error",
            message:
              `Market Order Rejected: Live market metadata is unavailable for '${params.symbol}'.`,
          };
        }

        const assetIsSpot =
          assetId >= 10000 &&
          assetId < 100000;

        if (
          params.isSpot !==
          assetIsSpot
        ) {
          return {
            status: "error",
            message:
              `Market Order Rejected: Market type does not match the resolved Hyperliquid asset identity for '${params.symbol}'.`,
          };
        }

        const rawDex =
          String(
            executionMarketMeta
              ?.dex || ""
          ).trim();

        const marketDex =
          rawDex &&
          rawDex.toLowerCase() !==
            "default"
            ? rawDex
            : "";

        let mids:
          Record<
            string,
            string
          >;

        try {
          mids =
            marketDex
              ? (
                  await infoClient
                    .allMids({
                      dex:
                        marketDex,
                    })
                ) as Record<
                  string,
                  string
                >
              : (
                  await infoClient
                    .allMids()
                ) as Record<
                  string,
                  string
                >;
        } catch (err: any) {
          return {
            status: "error",
            message:
              `Market Order Rejected: Fresh Hyperliquid midpoint data could not be loaded for '${params.symbol}' (${err?.message || err}).`,
          };
        }

        const allMids = mids;
        let rawMidStr: string | undefined;

        if (params.isSpot) {
          const spotPairId =
            converter.getSpotPairId(
              lookupSymbol
            );

          if (!spotPairId) {
            return {
              status: "error",
              message:
                `Market order failed: Canonical Hyperliquid Spot pair ID could not be resolved for ${lookupSymbol}.`,
            };
          }

          rawMidStr =
            allMids[spotPairId];
        } else {
          rawMidStr =
            allMids[params.symbol];
        }

        const freshMidPrice =
          Number.parseFloat(
            String(
              rawMidStr ?? ""
            )
          );

        if (
          !rawMidStr ||
          !Number.isFinite(
            freshMidPrice
          ) ||
          freshMidPrice <= 0
        ) {
          return {
            status: "error",
            message:
              `Market Order Rejected: No valid fresh Hyperliquid midpoint could be resolved for '${params.symbol}'.`,
          };
        }

        const MAX_MARKET_ENTRY_SLIPPAGE =
          0.05;

        const aggressivePrice =
          freshMidPrice *
          (
            params.side ===
            "BUY"
              ? 1 +
                MAX_MARKET_ENTRY_SLIPPAGE
              : 1 -
                MAX_MARKET_ENTRY_SLIPPAGE
          );

        const formattedMarketPrice =
          formatPrice(
            aggressivePrice,
            szDecimals,
            params.isSpot
              ? "spot"
              : "perp"
          );

        if (
          !Number.isFinite(
            Number(
              formattedMarketPrice
            )
          ) ||
          Number(
            formattedMarketPrice
          ) <= 0
        ) {
          return {
            status: "error",
            message:
              `Market Order Rejected: Hyperliquid market execution price formatting failed for '${params.symbol}'.`,
          };
        }

        executionPrice =
          formattedMarketPrice;

        executionTif =
          "Ioc";
      }

      if (
        params.isSpot &&
        (
          params.leverage !==
            undefined ||
          params.marginMode !==
            undefined
        )
      ) {
        return {
          status: "error",
          message:
            "Order Rejected: Spot orders must not include perpetual leverage or margin-mode settings.",
        };
      }

      const hasRequestedLeverage =
        params.leverage !==
        undefined;

      const hasRequestedMarginMode =
        params.marginMode !==
        undefined;

      if (
        !params.isSpot &&
        hasRequestedLeverage !==
          hasRequestedMarginMode
      ) {
        return {
          status: "error",
          message:
            "Order Rejected: Perpetual leverage and margin mode must be supplied together.",
        };
      }

      if (
        !params.isSpot &&
        hasRequestedLeverage &&
        hasRequestedMarginMode
      ) {
        const requestedLeverage =
          Number(
            params.leverage
          );

        const requestedMarginMode =
          String(
            params.marginMode
          )
            .trim()
            .toUpperCase();

        if (
          !Number.isInteger(
            requestedLeverage
          ) ||
          requestedLeverage < 1
        ) {
          return {
            status: "error",
            message:
              "Order Rejected: Perpetual leverage must be an integer of at least 1x.",
          };
        }

        if (
          requestedMarginMode !==
            "CROSS" &&
          requestedMarginMode !==
            "ISOLATED"
        ) {
          return {
            status: "error",
            message:
              "Order Rejected: Margin mode must be CROSS or ISOLATED.",
          };
        }

        if (
          assetId >= 10000 &&
          assetId < 100000
        ) {
          return {
            status: "error",
            message:
              "Order Rejected: Spot asset IDs cannot receive a perpetual leverage update.",
          };
        }

        const leverageMarketMeta =
          MarketRegistryService
            .getMarket(
              params.symbol
            );

        const authoritativeMaxLeverage =
          Number(
            (
              leverageMarketMeta as any
            )?.maxLeverage
          );

        if (
          Number.isFinite(
            authoritativeMaxLeverage
          ) &&
          authoritativeMaxLeverage >
            0 &&
          requestedLeverage >
            authoritativeMaxLeverage
        ) {
          return {
            status: "error",
            message:
              `Order Rejected: ${requestedLeverage}x exceeds the current Hyperliquid maximum of ${authoritativeMaxLeverage}x for ${params.symbol}.`,
          };
        }

        const normalizedSymbol =
          String(
            params.symbol || ""
          )
            .trim()
            .toUpperCase();

        const existingPosition =
          PositionManager
            .getPositions()
            .find(
              (position: any) =>
                String(
                  position?.symbol ||
                    ""
                )
                  .trim()
                  .toUpperCase() ===
                normalizedSymbol
            ) as any;

        const existingLeverage =
          Number(
            existingPosition
              ?.leverage
          );

        const existingMarginMode =
          String(
            existingPosition
              ?.marginMode ||
              existingPosition
                ?.marginType ||
                ""
          )
            .trim()
            .toUpperCase();

        const leverageAlreadyMatches =
          Boolean(
            existingPosition
          ) &&
          Number.isFinite(
            existingLeverage
          ) &&
          existingLeverage ===
            requestedLeverage &&
          existingMarginMode ===
            requestedMarginMode;

        if (
          !leverageAlreadyMatches
        ) {
          const leverageResponse =
            await exchangeClient
              .updateLeverage({
                asset:
                  assetId,
                isCross:
                  requestedMarginMode ===
                  "CROSS",
                leverage:
                  requestedLeverage,
              });

          if (
            leverageResponse
              ?.status !== "ok" ||
            leverageResponse
              ?.response?.type !==
              "default"
          ) {
            return {
              status: "error",
              message:
                "Order Rejected: Hyperliquid did not confirm the requested leverage and margin mode. The order was not submitted.",
            };
          }
        }
      }

      const refreshAfterAcceptedOrder =
        async () => {
          try {
            await hyperliquidService
              .syncRealTimeHyperliquidState(
                boundAddress,
                true
              );
          } catch (syncError) {
            console.warn(
              "[TradingEngine] Order was accepted by Hyperliquid, but immediate account refresh failed.",
              syncError
            );
          }
        };

      const response =
        await exchangeClient.order({
          orders: [
            {
              a: assetId,
              b: params.side === "BUY",
              p:
                executionPrice,
              s: formattedSize,
              r: params.reduceOnly,
              t: {
                limit: {
                  tif:
                    executionTif,
                },
              },
            },
          ],
          grouping: "na",
          builder: {
            b: builderAddress,
            f: builder.f,
          },
        });

      const firstStatus =
        response.response.data.statuses[0];

      if (!firstStatus) {
        return {
          status: "error",
          message: "Order Rejected: Hyperliquid returned an empty order status.",
        };
      }

      if (
        typeof firstStatus ===
        "string"
      ) {
        if (
          firstStatus ===
          "waitingForFill"
        ) {
          await refreshAfterAcceptedOrder();

          return {
            status: "success",
            message:
              `${normalizedOrderType === "MARKET" ? "Market order" : "Order"} accepted by Hyperliquid (${firstStatus}).`,
          };
        }

        if (
          firstStatus ===
          "waitingForTrigger" &&
          normalizedOrderType !==
            "MARKET"
        ) {
          await refreshAfterAcceptedOrder();

          return {
            status: "success",
            message:
              `Order accepted by Hyperliquid (${firstStatus}).`,
          };
        }

        return {
          status: "error",
          message:
            `Order Rejected: Unexpected Hyperliquid status '${firstStatus}'.`,
        };
      }

      if ("error" in firstStatus) {
        return {
          status: "error",
          message: `Hyperliquid rejected order: ${firstStatus.error}`,
        };
      }

      if (
        "resting" in
        firstStatus
      ) {
        if (
          normalizedOrderType ===
          "MARKET"
        ) {
          return {
            status: "error",
            message:
              "Market Order Rejected: Hyperliquid returned an unexpected resting status for an IOC market execution.",
          };
        }

        await refreshAfterAcceptedOrder();

        return {
          status: "success",
          message:
            `Limit order is resting on Hyperliquid. Order ID: ${firstStatus.resting.oid}`,
          orderId:
            String(
              firstStatus
                .resting
                .oid
            ),
        };
      }

      if (
        "filled" in
        firstStatus
      ) {
        await refreshAfterAcceptedOrder();

        return {
          status: "success",
          message:
            `${normalizedOrderType === "MARKET" ? "Market order" : "Limit order"} filled on Hyperliquid: ${firstStatus.filled.totalSz} @ ${firstStatus.filled.avgPx}`,
          orderId:
            String(
              firstStatus
                .filled
                .oid
            ),
        };
      }

      return {
        status: "error",
        message: "Order Rejected: Hyperliquid returned an unrecognized order result.",
      };
    } catch (err: any) {
      return {
        status: "error",
        message:
          err?.message ||
          "Order Rejected: Hyperliquid SDK order submission failed.",
      };
    }
  }

  public async cancelOrder(
    orderId: string
  ): Promise<any> {
    try {
      const normalizedOrderId =
        String(orderId || "").trim();

      if (!normalizedOrderId) {
        return {
          status: "error",
          message:
            "Cancel Rejected: Order ID is missing.",
        };
      }

      const openOrder =
        OrderManager
          .getOpenOrders()
          .find(
            (order) =>
              String(order.id) ===
              normalizedOrderId
          );

      if (!openOrder) {
        return {
          status: "error",
          message:
            `Cancel Rejected: Open order ${normalizedOrderId} is not present in the latest verified Hyperliquid open-order state.`,
        };
      }

      const oid =
        Number(normalizedOrderId);

      if (
        !Number.isSafeInteger(oid) ||
        oid <= 0
      ) {
        return {
          status: "error",
          message:
            `Cancel Rejected: Hyperliquid order ID '${normalizedOrderId}' is invalid.`,
        };
      }

      const converter =
        await hyperliquidExchangeClient
          .getSymbolConverter();

      let assetId: number;

      try {
        assetId =
          converter.getAssetId(
            openOrder.symbol
          );
      } catch (err: any) {
        return {
          status: "error",
          message:
            `Cancel Rejected: Could not resolve Hyperliquid asset ID for '${openOrder.symbol}' (${err?.message || err}).`,
        };
      }

      if (
        !Number.isInteger(assetId) ||
        assetId < 0
      ) {
        return {
          status: "error",
          message:
            `Cancel Rejected: Resolved asset ID for '${openOrder.symbol}' is invalid.`,
        };
      }

      const exchangeClient =
        await hyperliquidExchangeClient
          .getExchangeClient();

      const boundAddress =
        hyperliquidExchangeClient
          .getBoundAddress();

      if (
        !boundAddress ||
        !/^0x[a-f0-9]{40}$/.test(
          boundAddress
        )
      ) {
        return {
          status: "error",
          message:
            "Cancel Rejected: Active signing wallet could not be resolved.",
        };
      }

      const response =
        await exchangeClient.cancel({
          cancels: [
            {
              a: assetId,
              o: oid,
            },
          ],
        });

      const firstStatus =
        (response as any)?.response
          ?.data?.statuses?.[0];

      if (!firstStatus) {
        return {
          status: "error",
          message:
            "Cancel Failed: Hyperliquid returned an empty cancel status.",
        };
      }

      if (
        typeof firstStatus === "object" &&
        firstStatus !== null &&
        "error" in firstStatus
      ) {
        return {
          status: "error",
          message:
            `Hyperliquid Cancel Rejected: ${String(firstStatus.error)}`,
        };
      }

      if (
        firstStatus !== "success"
      ) {
        return {
          status: "error",
          message:
            `Cancel Failed: Unexpected Hyperliquid cancel status '${String(firstStatus)}'.`,
        };
      }

      await hyperliquidService
        .syncRealTimeHyperliquidState(
          boundAddress,
          true
        );

      return {
        status: "success",
        message:
          `Order ${normalizedOrderId} cancelled successfully on Hyperliquid.`,
      };
    } catch (err: any) {
      return {
        status: "error",
        message:
          err?.message ||
          "Cancel Failed: Hyperliquid SDK cancel submission failed.",
      };
    }
  }

  public async modifyOrder(
    orderId: string,
    newPrice: number,
    newSize: number
  ): Promise<any> {
    try {
      const normalizedOrderId =
        String(orderId || "").trim();

      if (!normalizedOrderId) {
        return {
          status: "error",
          message:
            "Modify Rejected: Order ID is missing.",
        };
      }

      const oid =
        Number(normalizedOrderId);

      if (
        !Number.isSafeInteger(oid) ||
        oid <= 0
      ) {
        return {
          status: "error",
          message:
            `Modify Rejected: Hyperliquid order ID '${normalizedOrderId}' is invalid.`,
        };
      }

      if (
        !Number.isFinite(newPrice) ||
        newPrice <= 0
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: New price must be greater than zero.",
        };
      }

      if (
        !Number.isFinite(newSize) ||
        newSize <= 0
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: New size must be greater than zero.",
        };
      }

      const openOrder =
        OrderManager
          .getOpenOrders()
          .find(
            (order: any) =>
              String(order.id) ===
              normalizedOrderId
          );

      if (!openOrder) {
        return {
          status: "error",
          message:
            `Modify Rejected: Order ${normalizedOrderId} is not present in the latest verified Hyperliquid open-order state.`,
        };
      }

      const orderRecord =
        openOrder as any;

      const localOrderType =
        String(
          orderRecord.type || ""
        ).toUpperCase();

      const exchangeOrderType =
        String(
          orderRecord.exchangeOrderType || ""
        );

      if (
        localOrderType !== "LIMIT" ||
        (
          exchangeOrderType &&
          exchangeOrderType !== "Limit"
        )
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: Only verified Hyperliquid LIMIT orders are enabled for native modification.",
        };
      }

      const side =
        String(
          orderRecord.side || ""
        ).toUpperCase();

      if (
        side !== "BUY" &&
        side !== "SELL"
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: Verified order side is invalid.",
        };
      }

      const symbol =
        String(
          orderRecord.symbol || ""
        ).trim();

      if (!symbol) {
        return {
          status: "error",
          message:
            "Modify Rejected: Verified order symbol is missing.",
        };
      }

      const currentTif =
        String(
          orderRecord.timeInForce ||
            "GTC"
        ).toUpperCase();

      if (
        currentTif !== "GTC" &&
        currentTif !== "ALO"
      ) {
        return {
          status: "error",
          message:
            `Modify Rejected: Time-in-force '${currentTif}' is not supported for native modification.`,
        };
      }

      const converter =
        await hyperliquidExchangeClient
          .getSymbolConverter();

      let assetId: number;
      let szDecimals: number;

      try {
        assetId =
          converter.getAssetId(
            symbol
          );

        szDecimals =
          converter.getSzDecimals(
            symbol
          );
      } catch (err: any) {
        return {
          status: "error",
          message:
            `Modify Rejected: Hyperliquid asset metadata could not be resolved for '${symbol}' (${err?.message || err}).`,
        };
      }

      if (
        !Number.isInteger(assetId) ||
        assetId < 0
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: Resolved Hyperliquid asset ID is invalid.",
        };
      }

      if (
        !Number.isInteger(szDecimals) ||
        szDecimals < 0
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: Resolved Hyperliquid size precision is invalid.",
        };
      }

      let formattedPrice: string;
      let formattedSize: string;

      try {
        formattedPrice =
          formatPrice(
            newPrice,
            szDecimals
          );

        formattedSize =
          formatSize(
            newSize,
            szDecimals
          );
      } catch (err: any) {
        return {
          status: "error",
          message:
            `Modify Rejected: Hyperliquid price/size formatting failed (${err?.message || err}).`,
        };
      }

      if (
        !Number.isFinite(
          Number.parseFloat(
            formattedPrice
          )
        ) ||
        Number.parseFloat(
          formattedPrice
        ) <= 0
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: Formatted Hyperliquid price is invalid.",
        };
      }

      if (
        !Number.isFinite(
          Number.parseFloat(
            formattedSize
          )
        ) ||
        Number.parseFloat(
          formattedSize
        ) <= 0
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: Formatted Hyperliquid size is invalid.",
        };
      }

      const exchangeClient =
        await hyperliquidExchangeClient
          .getExchangeClient();

      const boundAddress =
        hyperliquidExchangeClient
          .getBoundAddress();

      if (
        !boundAddress ||
        !/^0x[a-f0-9]{40}$/.test(
          boundAddress
        )
      ) {
        return {
          status: "error",
          message:
            "Modify Rejected: Active signing wallet could not be resolved.",
        };
      }

      const response =
        await exchangeClient.modify({
          oid,
          order: {
            a: assetId,
            b: side === "BUY",
            p: formattedPrice,
            s: formattedSize,
            r: Boolean(
              orderRecord.reduceOnly
            ),
            t: {
              limit: {
                tif:
                  currentTif === "ALO"
                    ? "Alo"
                    : "Gtc",
              },
            },
          },
        });

    if (
      response?.status !== "ok" ||
      response?.response?.type !==
        "default"
    ) {
      return {
        status: "error",
        message:
          "Modify Failed: Hyperliquid did not confirm the native modify action.",
      };
    }

    await hyperliquidService
      .syncRealTimeHyperliquidState(
        boundAddress,
        true
      );

    return {
      status: "success",
      message:
        `Order ${normalizedOrderId} modified successfully on Hyperliquid.`,
      orderId:
        normalizedOrderId,
    };
    } catch (err: any) {
      return {
        status: "error",
        message:
          err?.message ||
          "Modify Failed: Hyperliquid SDK modify submission failed.",
      };
    }
  }

  public async closePosition(
    positionId: string,
    exitPrice?: number,
    closeSize?: number
  ): Promise<any> {
    void exitPrice;

    try {
      await hyperliquidExchangeClient
        .getExchangeClient();

      const boundAddress =
        hyperliquidExchangeClient
          .getBoundAddress();

      if (
        !boundAddress ||
        !/^0x[a-f0-9]{40}$/.test(
          boundAddress
        )
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Active signing wallet could not be resolved.",
        };
      }

      const normalizedPositionId =
        String(positionId || "").trim();

      if (!normalizedPositionId) {
        return {
          status: "error",
          message:
            "Close Rejected: Position ID is missing.",
        };
      }

      const position =
        PositionManager
          .getPositions()
          .find((candidate: any) => {
            const cId = String(candidate.id || "").toLowerCase();
            const cSym = String(candidate.symbol || "").toLowerCase();
            const cCoin = String(candidate.coin || "").toLowerCase();
            const target = normalizedPositionId.toLowerCase();
            return (
              cId === target ||
              cSym === target ||
              cCoin === target ||
              cSym.replace(/-perp$/i, "") === target ||
              cSym.replace(/-spot$/i, "") === target ||
              (cId.includes(":") && cId.split(":")[1] === target)
            );
          });

      if (!position) {
        return {
          status: "error",
          message:
            `Close Rejected: Position '${normalizedPositionId}' is not present in the latest verified Hyperliquid position state.`,
        };
      }

      const positionRecord =
        position as any;

      const fullPositionSize =
        Number(positionRecord.size);

      if (
        !Number.isFinite(fullPositionSize) ||
        fullPositionSize <= 0
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Verified position size is invalid.",
        };
      }

      const requestedCloseSize =
        closeSize === undefined
          ? fullPositionSize
          : Number(closeSize);

      if (
        !Number.isFinite(requestedCloseSize) ||
        requestedCloseSize <= 0
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Close size must be greater than zero.",
        };
      }

      if (
        requestedCloseSize >
        fullPositionSize
      ) {
        return {
          status: "error",
          message:
            `Close Rejected: Requested close size ${requestedCloseSize} exceeds verified position size ${fullPositionSize}.`,
        };
      }

      const positionDirection =
        String(
          positionRecord.type ||
            positionRecord.side ||
            ""
        ).toUpperCase();

      if (
        positionDirection !== "LONG" &&
        positionDirection !== "SHORT"
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Verified position direction is invalid.",
        };
      }

      const symbol =
        String(
          positionRecord.symbol || ""
        ).trim();

      if (!symbol) {
        return {
          status: "error",
          message:
            "Close Rejected: Verified position symbol is missing.",
        };
      }

      const coin =
        String(
          positionRecord.coin || ""
        ).trim() ||
        String(positionRecord.symbol || "")
          .replace(/-PERP$/i, "")
          .replace(/-SPOT$/i, "")
          .trim();

      if (!coin) {
        return {
          status: "error",
          message:
            "Close Rejected: Hyperliquid position coin identifier is missing.",
        };
      }

      const dex =
        String(
          positionRecord.dex || ""
        ).trim();

      const converter =
        await hyperliquidExchangeClient
          .getSymbolConverter();

      let assetId: number | undefined;
      let szDecimals: number | undefined;

      try {
        const candidates = [symbol, coin, dex ? `${dex}:${coin}` : "", dex ? `${dex}:${symbol}` : ""].filter(Boolean);
        for (const candidate of candidates) {
          const testId = converter.getAssetId(candidate);
          const testDecimals = converter.getSzDecimals(candidate);
          if (testId !== undefined && testDecimals !== undefined) {
            assetId = testId;
            szDecimals = testDecimals;
            break;
          }
        }
      } catch (err: any) {
        return {
          status: "error",
          message:
            `Close Rejected: Hyperliquid asset metadata could not be resolved for '${symbol}' (${err?.message || err}).`,
        };
      }

      if (
        assetId === undefined ||
        !Number.isInteger(assetId) ||
        assetId < 0
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Resolved Hyperliquid asset ID is invalid.",
        };
      }

      if (
        szDecimals === undefined ||
        !Number.isInteger(szDecimals) ||
        szDecimals < 0
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Resolved Hyperliquid size precision is invalid.",
        };
      }

      const infoClient =
        hyperliquidExchangeClient
          .getInfoClient();

      const mids =
        dex.length > 0
          ? await infoClient.allMids({
              dex,
            })
          : await infoClient.allMids();

      const midDict = mids as Record<string, string>;
      const midRaw =
        midDict[coin] ??
        midDict[symbol] ??
        midDict[symbol.replace(/-PERP$/i, "")] ??
        (dex ? midDict[`${dex}:${coin}`] : undefined);

      let midPrice =
        midRaw !== undefined
          ? Number.parseFloat(String(midRaw))
          : NaN;

      if (!Number.isFinite(midPrice) || midPrice <= 0) {
        if (Number.isFinite(positionRecord.markPrice) && positionRecord.markPrice > 0) {
          midPrice = positionRecord.markPrice;
        } else {
          return {
            status: "error",
            message:
              `Close Rejected: Hyperliquid mid price for '${coin}' is unavailable.`,
          };
        }
      }

      const isBuy =
        positionDirection === "SHORT";

      const MAX_CLOSE_SLIPPAGE =
        0.05;

      const aggressivePrice =
        midPrice *
        (
          isBuy
            ? 1 + MAX_CLOSE_SLIPPAGE
            : 1 - MAX_CLOSE_SLIPPAGE
        );

      let formattedPrice: string;
      let formattedSize: string;

      try {
        formattedPrice =
          formatPrice(
            aggressivePrice,
            szDecimals
          );

        formattedSize =
          formatSize(
            requestedCloseSize,
            szDecimals
          );
      } catch (err: any) {
        return {
          status: "error",
          message:
            `Close Rejected: Hyperliquid price/size formatting failed (${err?.message || err}).`,
        };
      }

      if (
        !Number.isFinite(
          Number.parseFloat(formattedPrice)
        ) ||
        Number.parseFloat(
          formattedPrice
        ) <= 0
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Formatted close price is invalid.",
        };
      }

      if (
        !Number.isFinite(
          Number.parseFloat(formattedSize)
        ) ||
        Number.parseFloat(
          formattedSize
        ) <= 0
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Formatted close size is invalid.",
        };
      }

      const exchangeClient =
        await hyperliquidExchangeClient
          .getExchangeClient();

      if (
        !boundAddress ||
        !/^0x[a-f0-9]{40}$/.test(
          boundAddress
        )
      ) {
        return {
          status: "error",
          message:
            "Close Rejected: Active signing wallet could not be resolved.",
        };
      }

      const isSpot =
        Boolean(positionRecord.isSpot) ||
        symbol.endsWith("-SPOT") ||
        (assetId !== undefined && assetId >= 10000);

      const response =
        await exchangeClient.order({
          orders: [
            {
              a: assetId,
              b: isBuy,
              p: formattedPrice,
              s: formattedSize,
              r: isSpot ? false : true,
              t: {
                limit: {
                  tif: "Ioc",
                },
              },
            },
          ],
          grouping: "na",
        });

      const firstStatus =
        response?.response
          ?.data?.statuses?.[0];

      if (!firstStatus) {
        return {
          status: "error",
          message:
            "Close Failed: Hyperliquid returned an empty order status.",
        };
      }

      if (
        typeof firstStatus === "string"
      ) {
        if (
          firstStatus ===
            "waitingForFill" ||
          firstStatus ===
            "waitingForTrigger"
        ) {
          await hyperliquidService
            .syncRealTimeHyperliquidState(
              boundAddress,
              true
            );

          return {
            status: "success",
            message:
              `Position close accepted by Hyperliquid (${firstStatus}).`,
          };
        }

        return {
          status: "error",
          message:
            `Close Failed: Unexpected Hyperliquid status '${firstStatus}'.`,
        };
      }

      if ("error" in firstStatus) {
        return {
          status: "error",
          message:
            `Hyperliquid Close Rejected: ${firstStatus.error}`,
        };
      }

      if ("filled" in firstStatus) {
        await hyperliquidService
          .syncRealTimeHyperliquidState(
            boundAddress,
            true
          );

        return {
          status: "success",
          message:
            `Position closed on Hyperliquid: ${firstStatus.filled.totalSz} @ ${firstStatus.filled.avgPx}.`,
          orderId:
            String(
              firstStatus.filled.oid
            ),
        };
      }

      if ("resting" in firstStatus) {
        return {
          status: "error",
          message:
            `Close Failed: IOC close unexpectedly returned a resting order (OID: ${firstStatus.resting.oid}).`,
        };
      }

      return {
        status: "error",
        message:
          "Close Failed: Hyperliquid returned an unrecognized close result.",
      };
    } catch (err: any) {
      return {
        status: "error",
        message:
          err?.message ||
          "Close Failed: Hyperliquid SDK close submission failed.",
      };
    }
  }

  public async closeAllPositions(): Promise<any> {
    try {
      await hyperliquidExchangeClient
        .getExchangeClient();

      const boundAddress =
        hyperliquidExchangeClient
          .getBoundAddress();

      if (
        !boundAddress ||
        !/^0x[a-f0-9]{40}$/.test(
          boundAddress
        )
      ) {
        return {
          status: "error",
          count: 0,
          filledCount: 0,
          failedCount: 0,
          message:
            "Close All Rejected: Active signing wallet could not be resolved.",
        };
      }

      await hyperliquidService
        .syncRealTimeHyperliquidState(
          boundAddress,
          true
        );

      const hip3SyncStatus =
        hyperliquidService
          .getHip3SyncStatus();

      if (
        hip3SyncStatus.isDegraded
      ) {
        return {
          status: "error",
          count: 0,
          filledCount: 0,
          failedCount: 0,
          message:
            `Close All Rejected: Hyperliquid HIP-3 position state could not be fully verified.${hip3SyncStatus.lastError ? ` ${hip3SyncStatus.lastError}` : ""}`,
        };
      }

      const positions =
        PositionManager.getPositions();

      if (positions.length === 0) {
        return {
          status: "success",
          count: 0,
          filledCount: 0,
          failedCount: 0,
          message:
            "No verified Hyperliquid perpetual positions are currently open.",
        };
      }

      const infoClient =
        hyperliquidExchangeClient
          .getInfoClient();

      const converter =
        await hyperliquidExchangeClient
          .getSymbolConverter();

      const dexNames =
        Array.from(
          new Set(
            positions.map((position: any) =>
              String(
                position.dex || ""
              ).trim()
            )
          )
        );

      const midsEntries =
        await Promise.all(
          dexNames.map(
            async (dexName) => {
              const mids =
                dexName
                  ? await infoClient.allMids({
                      dex: dexName,
                    })
                  : await infoClient.allMids();

              return [
                dexName,
                mids as Record<
                  string,
                  string
                >,
              ] as const;
            }
          )
        );

      const midsByDex =
        new Map<
          string,
          Record<string, string>
        >(midsEntries);

      const prepared: Array<{
        positionId: string;
        symbol: string;
        coin: string;
        dex: string;
        order: {
          a: number;
          b: boolean;
          p: string;
          s: string;
          r: boolean;
          t: {
            limit: {
              tif: "Ioc";
            };
          };
        };
      }> = [];

      const preflightFailures:
        string[] = [];

      const MAX_CLOSE_SLIPPAGE =
        0.05;

      for (const rawPosition of positions) {
        const position =
          rawPosition as any;

        const positionId =
          String(
            position.id ||
              position.symbol ||
              ""
          ).trim();

        const symbol =
          String(
            position.symbol || ""
          ).trim();

        const coin =
          String(
            position.coin || ""
          ).trim();

        if (!coin) continue;

        const dex =
          String(
            position.dex || ""
          ).trim();

        const canonicalSymbol =
          dex &&
          !coin.includes(":")
            ? `${dex}:${coin}`
            : coin;

        const direction =
          String(
            position.type ||
              position.side ||
              ""
          ).toUpperCase();

        const size =
          Number(position.size);

        if (
          !positionId ||
          !symbol ||
          !coin
        ) {
          preflightFailures.push(
            `${positionId || symbol || coin || "UNKNOWN"}: missing verified Hyperliquid position identity`
          );
          continue;
        }

        if (
          direction !== "LONG" &&
          direction !== "SHORT"
        ) {
          preflightFailures.push(
            `${positionId}: invalid verified position direction`
          );
          continue;
        }

        if (
          !Number.isFinite(size) ||
          size <= 0
        ) {
          preflightFailures.push(
            `${positionId}: invalid verified position size`
          );
          continue;
        }

        let assetId: number | undefined;
        let szDecimals: number | undefined;

        try {
          const candidates = [
            canonicalSymbol,
            symbol,
            coin,
            dex && !coin.includes(":") ? `${dex}:${coin}` : "",
            dex && !symbol.includes(":") ? `${dex}:${symbol}` : ""
          ].filter(Boolean);
          for (const candidate of candidates) {
            const testId = converter.getAssetId(candidate);
            const testDecimals = converter.getSzDecimals(candidate);
            if (testId !== undefined && testDecimals !== undefined) {
              assetId = testId;
              szDecimals = testDecimals;
              break;
            }
          }
        } catch (err: any) {
          preflightFailures.push(
            `${positionId}: Hyperliquid asset metadata resolution failed (${err?.message || err})`
          );
          continue;
        }

        if (
          assetId === undefined ||
          !Number.isInteger(assetId) ||
          assetId < 0 ||
          szDecimals === undefined ||
          !Number.isInteger(
            szDecimals
          ) ||
          szDecimals < 0
        ) {
          preflightFailures.push(
            `${positionId}: invalid Hyperliquid asset metadata`
          );
          continue;
        }

        const mids =
          midsByDex.get(dex);

        const midRaw =
          mids?.[coin] ??
          mids?.[symbol] ??
          mids?.[symbol.replace(/-PERP$/i, "")] ??
          (dex ? mids?.[`${dex}:${coin}`] : undefined);

        let midPrice =
          midRaw !== undefined
            ? Number.parseFloat(String(midRaw))
            : NaN;

        if (!Number.isFinite(midPrice) || midPrice <= 0) {
          if (Number.isFinite(position.markPrice) && position.markPrice > 0) {
            midPrice = position.markPrice;
          } else {
            preflightFailures.push(
              `${positionId}: Hyperliquid mid price unavailable for ${coin}`
            );
            continue;
          }
        }

        const isBuy =
          direction === "SHORT";

        const aggressivePrice =
          midPrice *
          (
            isBuy
              ? 1 +
                MAX_CLOSE_SLIPPAGE
              : 1 -
                MAX_CLOSE_SLIPPAGE
          );

        let formattedPrice: string;
        let formattedSize: string;

        try {
          formattedPrice =
            formatPrice(
              aggressivePrice,
              szDecimals
            );

          formattedSize =
            formatSize(
              size,
              szDecimals
            );
        } catch (err: any) {
          preflightFailures.push(
            `${positionId}: Hyperliquid price/size formatting failed (${err?.message || err})`
          );
          continue;
        }

        const parsedPrice =
          Number.parseFloat(
            formattedPrice
          );

        const parsedSize =
          Number.parseFloat(
            formattedSize
          );

        if (
          !Number.isFinite(
            parsedPrice
          ) ||
          parsedPrice <= 0 ||
          !Number.isFinite(
            parsedSize
          ) ||
          parsedSize <= 0
        ) {
          preflightFailures.push(
            `${positionId}: formatted close price or size is invalid`
          );
          continue;
        }

        const isSpot =
          Boolean(position.isSpot) ||
          symbol.endsWith("-SPOT") ||
          (assetId !== undefined && assetId >= 10000);

        prepared.push({
          positionId,
          symbol,
          coin,
          dex,
          order: {
            a: assetId,
            b: isBuy,
            p: formattedPrice,
            s: formattedSize,
            r: isSpot ? false : true,
            t: {
              limit: {
                tif: "Ioc",
              },
            },
          },
        });
      }

      if (prepared.length === 0) {
        return {
          status: "error",
          count: 0,
          filledCount: 0,
          failedCount:
            positions.length,
          message:
            `Close All Rejected: No verified position could be prepared for Hyperliquid execution.${preflightFailures.length > 0 ? ` ${preflightFailures.join(" | ")}` : ""}`,
        };
      }

      const exchangeClient =
        await hyperliquidExchangeClient
          .getExchangeClient();

      if (
        !boundAddress ||
        !/^0x[a-f0-9]{40}$/.test(
          boundAddress
        )
      ) {
        return {
          status: "error",
          count: 0,
          filledCount: 0,
          failedCount:
            positions.length,
          message:
            "Close All Rejected: Active signing wallet could not be resolved.",
        };
      }

      const response =
        await exchangeClient.order({
          orders:
            prepared.map(
              (item) =>
                item.order
            ),
          grouping: "na",
        });

      const statuses =
        response?.response
          ?.data?.statuses;

      if (
        !Array.isArray(statuses) ||
        statuses.length === 0
      ) {
        return {
          status: "error",
          count: 0,
          filledCount: 0,
          failedCount:
            positions.length,
          message:
            "Close All Failed: Hyperliquid returned no close-order statuses.",
        };
      }

      let acceptedCount = 0;
      let filledCount = 0;

      const executionFailures =
        [...preflightFailures];

      for (
        let index = 0;
        index < prepared.length;
        index++
      ) {
        const item =
          prepared[index];

        const status =
          statuses[index];

        if (!status) {
          executionFailures.push(
            `${item.positionId}: Hyperliquid returned no status`
          );
          continue;
        }

        if (
          typeof status === "string"
        ) {
          if (
            status ===
              "waitingForFill" ||
            status ===
              "waitingForTrigger"
          ) {
            acceptedCount++;
            continue;
          }

          executionFailures.push(
            `${item.positionId}: unexpected Hyperliquid status '${status}'`
          );
          continue;
        }

        if ("error" in status) {
          executionFailures.push(
            `${item.positionId}: ${String(status.error)}`
          );
          continue;
        }

        if ("filled" in status) {
          acceptedCount++;
          filledCount++;
          continue;
        }

        if ("resting" in status) {
          executionFailures.push(
            `${item.positionId}: IOC close unexpectedly rested as order ${status.resting.oid}`
          );
          continue;
        }

        executionFailures.push(
          `${item.positionId}: unrecognized Hyperliquid close result`
        );
      }

      if (acceptedCount > 0) {
        await hyperliquidService
          .syncRealTimeHyperliquidState(
            boundAddress,
            true
          );
      }

      const failedCount =
        positions.length -
        acceptedCount;

      if (acceptedCount === 0) {
        return {
          status: "error",
          count: 0,
          filledCount: 0,
          failedCount,
          message:
            `Close All Failed: Hyperliquid accepted none of the ${positions.length} verified positions.${executionFailures.length > 0 ? ` ${executionFailures.join(" | ")}` : ""}`,
        };
      }

      return {
        status: "success",
        count: acceptedCount,
        filledCount,
        failedCount,
        message:
          `Close All submitted to Hyperliquid: ${filledCount} filled, ${acceptedCount - filledCount} accepted/pending, ${failedCount} failed out of ${positions.length}.`,
      };
    } catch (err: any) {
      return {
        status: "error",
        count: 0,
        filledCount: 0,
        message:
          err?.message ||
          "Close All Failed: Hyperliquid SDK batch close submission failed.",
      };
    }
  }

  public async updatePositionTpSl(
    positionId: string,
    tpPrice: number | null,
    slPrice: number | null
  ): Promise<any> {
    void positionId;
    void tpPrice;
    void slPrice;

    return {
      status: "error",
      message:
        "Live TP/SL modification is not enabled yet. No local position was changed.",
    };
  }

  public async updatePositionLeverage(
    positionId: string,
    leverage: number
  ): Promise<any> {
    try {
      const normalizedPositionId =
        String(
          positionId || ""
        ).trim();

      if (!normalizedPositionId) {
        return {
          status: "error",
          message:
            "Leverage Rejected: Position ID is missing.",
        };
      }

      if (
        !Number.isInteger(
          leverage
        ) ||
        leverage < 1
      ) {
        return {
          status: "error",
          message:
            "Leverage Rejected: Leverage must be an integer of at least 1x.",
        };
      }

      const position =
        PositionManager
          .getPositions()
          .find(
            (item: any) =>
              String(
                item.id
              ) ===
              normalizedPositionId
          );

      if (!position) {
        return {
          status: "error",
          message:
            `Leverage Rejected: Position '${normalizedPositionId}' is not present in the latest verified Hyperliquid position state.`,
        };
      }

      const positionRecord =
        position as any;

      const symbol =
        String(
          positionRecord.symbol ||
            ""
        ).trim();

      if (!symbol) {
        return {
          status: "error",
          message:
            "Leverage Rejected: Verified position symbol is missing.",
        };
      }

      const marginMode =
        String(
          positionRecord.marginMode ||
            positionRecord.marginType ||
            ""
        )
          .trim()
          .toUpperCase();

      let isCross:
        boolean;

      if (
        marginMode === "CROSS"
      ) {
        isCross = true;
      } else if (
        marginMode ===
        "ISOLATED"
      ) {
        isCross = false;
      } else {
        return {
          status: "error",
          message:
            `Leverage Rejected: Verified position margin mode '${marginMode || "UNKNOWN"}' cannot be safely resolved.`,
        };
      }

      const converter =
        await hyperliquidExchangeClient
          .getSymbolConverter();

      let assetId:
        number;

      try {
        assetId =
          converter.getAssetId(
            symbol
          );
      } catch (err: any) {
        return {
          status: "error",
          message:
            `Leverage Rejected: Hyperliquid asset metadata could not be resolved for '${symbol}' (${err?.message || err}).`,
        };
      }

      if (
        !Number.isInteger(
          assetId
        ) ||
        assetId < 0
      ) {
        return {
          status: "error",
          message:
            "Leverage Rejected: Resolved Hyperliquid asset ID is invalid.",
        };
      }

      if (
        assetId >= 10000 &&
        assetId < 100000
      ) {
        return {
          status: "error",
          message:
            "Leverage Rejected: Spot assets do not support perpetual leverage updates.",
        };
      }

      const exchangeClient =
        await hyperliquidExchangeClient
          .getExchangeClient();

      const boundAddress =
        hyperliquidExchangeClient
          .getBoundAddress();

      if (
        !boundAddress ||
        !/^0x[a-f0-9]{40}$/.test(
          boundAddress
        )
      ) {
        return {
          status: "error",
          message:
            "Leverage Rejected: Active signing wallet could not be resolved.",
        };
      }

      const response =
        await exchangeClient
          .updateLeverage({
            asset:
              assetId,
            isCross,
            leverage,
          });

      if (
        response?.status !==
          "ok" ||
        response?.response?.type !==
          "default"
      ) {
        return {
          status: "error",
          message:
            "Leverage Failed: Hyperliquid did not confirm the leverage update.",
        };
      }

      await hyperliquidService
        .syncRealTimeHyperliquidState(
          boundAddress,
          true
        );

      return {
        status: "success",
        message:
          `${symbol} leverage updated to ${leverage}x on Hyperliquid while preserving ${isCross ? "Cross" : "Isolated"} margin mode.`,
      };
    } catch (err: any) {
      return {
        status: "error",
        message:
          err?.message ||
          "Leverage Failed: Hyperliquid SDK leverage update failed.",
      };
    }
  }

  public updateLivePrices(tokens: TokenMetadata[], addNotification?: any): void {
    const updated = MarketDataManager.updateLivePrices(tokens);
    // Note: React states are updated at App.tsx by reacting to state subscribe callback
  }

  private checkAndProcessOrderFills(prices: Record<string, number>) {
    // Client-side simulated order matching disabled
    return;
  }

  private addTradeToHistory(trade: TradeHistoryItem) {
    void trade;
  }

  // --- External Direct Transfer Routing ---

  public async transfer(amount: number, direction: "spot_to_perp" | "perp_to_spot"): Promise<{ status: "success" | "error"; message: string }> {
    return PortfolioManager.transfer(amount, direction);
  }
}

export const tradingEngine = new ModularTradingEngine();
export const tradingEngineInstance = tradingEngine;
export default tradingEngine;

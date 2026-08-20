/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { tradingEngine as modularEngine } from "./exchange/TradingEngine";
export type { TradingEngineState } from "./exchange/TradingEngine";

export interface TradingEngine {
  getState(): any;
  clearAccountState(): void;
  getAvailableBalance(): number;
  getPortfolioValue(tokens: any[]): number;
  placeOrder(params: any): Promise<any>;
  cancelOrder(orderId: string): Promise<any>;
  modifyOrder(
    orderId: string,
    newPrice: number,
    newSize: number
  ): Promise<any>;
  closePosition(positionId: string, exitPrice?: number, closeSize?: number): Promise<any>;
  closeAllPositions(): Promise<any>;
  updatePositionTpSl(positionId: string, tpPrice: number | null, slPrice: number | null): Promise<any>;
  updatePositionLeverage(positionId: string, leverage: number): Promise<any>;
  updateLivePrices(tokens: any[], addNotification?: any): void;
  subscribe(callback: (state: any) => void): () => void;
  transfer(amount: number, direction: "spot_to_perp" | "perp_to_spot"): Promise<any>;
}

export const tradingEngine = modularEngine;

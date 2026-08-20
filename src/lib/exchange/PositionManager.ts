/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Position } from "../../types";
import { MarketDataManager } from "./MarketDataManager";

class PositionManagerService {
  private positions: Position[] = [];
  private listeners: Set<(positions: Position[]) => void> = new Set();

  constructor() {
    this.loadState();
    if (typeof window !== "undefined") {
      window.addEventListener("trust-shield-mode-changed", () => {
        this.loadState();
        this.notifyListeners();
      });
    }
  }

  private loadState() {
    this.positions = [];

    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_positions");
    }
  }

  private saveState() {
    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_positions");
    }

    this.notifyListeners();
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => listener([...this.positions]));
  }

  public subscribe(callback: (positions: Position[]) => void): () => void {
    this.listeners.add(callback);
    callback([...this.positions]);
    return () => {
      this.listeners.delete(callback);
    };
  }

  public getPositions(): Position[] {
    return [...this.positions];
  }

  public replaceAllFromHyperliquid(positions: Position[]): void {
    this.positions = [...positions];

    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_positions");
    }

    this.notifyListeners();
  }

  public addOrUpdatePosition(pos: Position) {
    const idx = this.positions.findIndex((p) => p.symbol === pos.symbol && p.type === pos.type);
    if (idx !== -1) {
      // Merge position sizes
      const current = this.positions[idx];
      const newSize = current.size + pos.size;
      const totalCost = (current.entryPrice * current.size) + (pos.entryPrice * pos.size);
      const newEntry = totalCost / newSize;
      const newMargin = current.margin + pos.margin;

      this.positions[idx] = {
        ...current,
        size: newSize,
        entryPrice: newEntry,
        margin: newMargin,
      };
    } else {
      this.positions.push(pos);
    }
    this.saveState();
  }

  public closePosition(positionId: string): Position | null {
    const idx = this.positions.findIndex((p) => p.id === positionId);
    if (idx !== -1) {
      const pos = this.positions[idx];
      this.positions.splice(idx, 1);
      this.saveState();
      return pos;
    }
    return null;
  }

  public closeAllPositions(): Position[] {
    const closed = [...this.positions];
    this.positions = [];
    this.saveState();
    return closed;
  }

  public updateTpSl(positionId: string, tpPrice: number | null, slPrice: number | null): boolean {
    const idx = this.positions.findIndex((p) => p.id === positionId);
    if (idx !== -1) {
      this.positions[idx] = {
        ...this.positions[idx],
        tpPrice,
        slPrice,
      };
      this.saveState();
      return true;
    }
    return false;
  }

  public updateLeverage(positionId: string, leverage: number): boolean {
    const idx = this.positions.findIndex((p) => p.id === positionId);
    if (idx !== -1) {
      const pos = this.positions[idx];
      // Adjust margin based on leverage
      const sizeValue = pos.size * pos.entryPrice;
      const newMargin = sizeValue / leverage;

      this.positions[idx] = {
        ...pos,
        leverage,
        margin: newMargin,
      };
      this.saveState();
      return true;
    }
    return false;
  }

  public updateUnrealizedPnL(prices: Record<string, number>) {
    if (this.positions.length === 0) return;
    let changed = false;
    this.positions = this.positions.map((pos) => {
      const markPrice = prices[pos.symbol.toUpperCase()] || MarketDataManager.getPrice(pos.symbol) || pos.entryPrice;
      if (markPrice === pos.markPrice) return pos;

      changed = true;
      const isLong = pos.type === "LONG";
      const priceDiff = isLong ? markPrice - pos.entryPrice : pos.entryPrice - markPrice;
      const unrealizedPnl = priceDiff * pos.size;
      const costBasis = pos.entryPrice * pos.size;
      const unrealizedPnlPercent = costBasis > 0 ? (unrealizedPnl / (costBasis / pos.leverage)) * 100 : 0;

      // Check liquidation
      const marginRatio = 0.05; // 5% maintenance margin
      const liqPrice = isLong 
        ? pos.entryPrice * (1 - (1 / pos.leverage) + marginRatio)
        : pos.entryPrice * (1 + (1 / pos.leverage) - marginRatio);

      return {
        ...pos,
        markPrice,
        liqPrice: Number(liqPrice.toFixed(2)),
        unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
        unrealizedPnlPercent: Number(unrealizedPnlPercent.toFixed(2)),
      };
    });

    if (changed) {
      this.saveState();
    }
  }

  public clearAll() {
    this.positions = [];
    this.saveState();
  }
}

export const PositionManager = new PositionManagerService();

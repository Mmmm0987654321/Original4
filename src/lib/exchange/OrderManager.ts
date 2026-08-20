/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OpenOrder } from "../../types";
import { StorageAdapter } from "./StorageAdapter";

class OrderManagerService {
  private openOrders: OpenOrder[] = [];
  private orderHistory: OpenOrder[] = [];
  private listeners: Set<(orders: OpenOrder[], history: OpenOrder[]) => void> = new Set();

  constructor() {
    this.loadState();
    if (typeof window !== "undefined") {
      window.addEventListener("trust-shield-mode-changed", () => {
        this.loadState();
        this.notifyListeners();
      });
    }
  }

  private cleanExpiredHistory() {
    const now = Date.now();
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    
    this.orderHistory = this.orderHistory.filter(item => {
      const itemMs = (item as any).timestampMs || now;
      return (now - itemMs) <= SEVEN_DAYS_MS;
    });
  }

  private loadState() {
    this.openOrders = [];
    this.orderHistory = [];

    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_open_orders");
      localStorage.removeItem("exchange_order_history");
    }
  }

  private saveState() {
    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_open_orders");
      localStorage.removeItem("exchange_order_history");
    }

    this.notifyListeners();
  }

  public notifyListeners() {
    this.listeners.forEach((listener) => listener([...this.openOrders], [...this.orderHistory]));
  }

  public subscribe(callback: (orders: OpenOrder[], history: OpenOrder[]) => void): () => void {
    this.listeners.add(callback);
    callback([...this.openOrders], [...this.orderHistory]);
    return () => {
      this.listeners.delete(callback);
    };
  }

  public getOpenOrders(): OpenOrder[] {
    return [...this.openOrders];
  }

  public replaceAllFromHyperliquid(orders: OpenOrder[]): void {
    this.openOrders = [...orders];
    this.orderHistory = [];

    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_open_orders");
      localStorage.removeItem("exchange_order_history");
    }

    this.notifyListeners();
  }

  public getOrderHistory(): OpenOrder[] {
    return [...this.orderHistory];
  }

  public addOrder(order: OpenOrder) {
    const orderWithMs = {
      ...order,
      timestampMs: (order as any).timestampMs || Date.now(),
    };
    this.openOrders.unshift(orderWithMs);
    this.orderHistory.unshift({ ...orderWithMs });
    this.saveState();
  }

  public cancelOrder(orderId: string): OpenOrder | null {
    const idx = this.openOrders.findIndex((o) => o.id === orderId);
    if (idx !== -1) {
      const cancelled = { ...this.openOrders[idx], status: "CANCELLED" as const };
      this.openOrders.splice(idx, 1);
      
      // Update history
      const histIdx = this.orderHistory.findIndex((o) => o.id === orderId);
      if (histIdx !== -1) {
        this.orderHistory[histIdx] = cancelled;
      } else {
        this.orderHistory.unshift(cancelled);
      }

      this.saveState();
      return cancelled;
    }
    return null;
  }

  public fillOrder(orderId: string): OpenOrder | null {
    const idx = this.openOrders.findIndex((o) => o.id === orderId);
    if (idx !== -1) {
      const filled = { ...this.openOrders[idx], status: "FILLED" as const, filled: this.openOrders[idx].size };
      this.openOrders.splice(idx, 1);

      // Update history
      const histIdx = this.orderHistory.findIndex((o) => o.id === orderId);
      if (histIdx !== -1) {
        this.orderHistory[histIdx] = filled;
      } else {
        this.orderHistory.unshift(filled);
      }

      this.saveState();
      return filled;
    }
    return null;
  }

  public clearAll() {
    this.openOrders = [];
    this.orderHistory = [];
    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_open_orders");
      localStorage.removeItem("exchange_order_history");
    }
    this.saveState();
  }
}

export const OrderManager = new OrderManagerService();

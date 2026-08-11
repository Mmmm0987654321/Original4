/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type NotificationType = "info" | "success" | "warning" | "error";

export interface NotificationCallback {
  (title: string, description: string, type: NotificationType): void;
}

class NotificationManagerService {
  private listeners: Set<NotificationCallback> = new Set();

  public subscribe(callback: NotificationCallback): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  public notify(title: string, description: string, type: NotificationType = "info"): void {
    this.listeners.forEach((listener) => {
      try {
        listener(title, description, type);
      } catch (err) {
        console.error("Error in notification listener:", err);
      }
    });
  }

  public notifyOrderFilled(symbol: string, side: string, size: number, price: number): void {
    this.notify(
      "Order Executed",
      `${side} ${size} ${symbol} filled at $${price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
      "success"
    );
  }

  public notifyOrderCancelled(symbol: string, side: string, size: number): void {
    this.notify(
      "Order Cancelled",
      `${side} ${size} ${symbol} order was successfully cancelled`,
      "info"
    );
  }

  public notifyError(title: string, errorMsg: string): void {
    this.notify(title, errorMsg, "error");
  }
}

export const NotificationManager = new NotificationManagerService();

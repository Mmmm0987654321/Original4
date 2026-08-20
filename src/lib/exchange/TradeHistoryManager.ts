import type {
  TradeHistoryItem,
} from "../../types";

class TradeHistoryManagerService {
  private tradeHistory:
    TradeHistoryItem[] = [];

  private listeners =
    new Set<() => void>();

  public getTradeHistory():
    TradeHistoryItem[] {
    return this.tradeHistory.map(
      (item) => ({
        ...item,
      })
    );
  }

  public replaceAllFromHyperliquid(
    items: TradeHistoryItem[]
  ): void {
    this.tradeHistory =
      Array.isArray(items)
        ? items
            .map((item) => ({
              ...item,
            }))
            .sort(
              (a, b) =>
                Number(
                  b.timestampMs || 0
                ) -
                Number(
                  a.timestampMs || 0
                )
            )
            .slice(0, 2000)
        : [];

    this.notifyListeners();
  }

  public clearAll(): void {
    this.tradeHistory = [];

    if (
      typeof localStorage !==
      "undefined"
    ) {
      localStorage.removeItem(
        "exchange_trade_history"
      );
    }

    this.notifyListeners();
  }

  public subscribe(
    listener: () => void
  ): () => void {
    this.listeners.add(
      listener
    );

    return () => {
      this.listeners.delete(
        listener
      );
    };
  }

  private notifyListeners(): void {
    this.listeners.forEach(
      (listener) => {
        try {
          listener();
        } catch {
          // Listener failures must not
          // corrupt verified exchange state.
        }
      }
    );
  }
}

export const TradeHistoryManager =
  new TradeHistoryManagerService();

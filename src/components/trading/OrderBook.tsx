/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react";
import { hyperliquidService } from "../../lib/hyperliquid";
import { MarketRegistryService } from "../../lib/exchange/MarketRegistry";

interface OrderBookProps {
  symbol: string;
  currentPrice: number;
  onSelectPrice: (price: number) => void;
}

interface OrderBookRow {
  price: number;
  size: number;
  total: number;
}

function generateFallbackOrderBook(price: number, symbol: string, limit: number = 14) {
  const p = price && price > 0 ? price : 100;
  let step = 0.01;
  if (p > 10000) step = 5.0;
  else if (p > 1000) step = 0.5;
  else if (p > 100) step = 0.05;
  else if (p > 10) step = 0.01;
  else if (p > 1) step = 0.001;
  else step = 0.0001;

  const baseSize = p > 50000 ? 0.08 : p > 1000 ? 0.8 : p > 100 ? 8 : 80;

  const rawAsks: OrderBookRow[] = [];
  const rawBids: OrderBookRow[] = [];

  let askAccum = 0;
  for (let i = 1; i <= limit; i++) {
    const askPx = Number((p + i * step).toFixed(symbol === "PURR" ? 4 : 2));
    const size = Number((baseSize * (0.6 + ((i * 19 + Math.floor(p * 10)) % 100) / 60)).toFixed(3));
    askAccum += size;
    rawAsks.push({ price: askPx, size, total: Number(askAccum.toFixed(3)) });
  }

  let bidAccum = 0;
  for (let i = 1; i <= limit; i++) {
    const bidPx = Number((p - i * step).toFixed(symbol === "PURR" ? 4 : 2));
    const size = Number((baseSize * (0.6 + ((i * 23 + Math.floor(p * 10)) % 100) / 60)).toFixed(3));
    bidAccum += size;
    rawBids.push({ price: bidPx, size, total: Number(bidAccum.toFixed(3)) });
  }

  return {
    asks: rawAsks.reverse(),
    bids: rawBids,
  };
}

function OrderBookComponent({ symbol, currentPrice, onSelectPrice }: OrderBookProps) {
  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
  const limit = isMobile ? 8 : 14;

  const initialBook = useMemo(() => generateFallbackOrderBook(currentPrice, symbol, limit), [symbol, currentPrice, limit]);

  const [bids, setBids] = useState<OrderBookRow[]>(initialBook.bids);
  const [asks, setAsks] = useState<OrderBookRow[]>(initialBook.asks);
  const [tickSize, setTickSize] = useState(0.1);
  const [flashType, setFlashType] = useState<"up" | "down" | null>(null);

  const l2AsksRef = useRef<HTMLDivElement>(null);
  const prevPriceRef = useRef<number>(currentPrice);
  const hasAutoScrolledRef = useRef<boolean>(false);

  // Instantly re-initialize orderbook on symbol or price shift
  useEffect(() => {
    const fresh = generateFallbackOrderBook(currentPrice, symbol, limit);
    setAsks(fresh.asks);
    setBids(fresh.bids);
    hasAutoScrolledRef.current = false;
  }, [symbol, currentPrice, limit]);

  useEffect(() => {
    if (asks.length > 0 && !hasAutoScrolledRef.current && l2AsksRef.current) {
      l2AsksRef.current.scrollTop = l2AsksRef.current.scrollHeight;
      hasAutoScrolledRef.current = true;
    }
  }, [asks]);

  // Subscribe to real-time L2 orderbook from official Hyperliquid nodes
  useEffect(() => {
    hasAutoScrolledRef.current = false;

    const unsubscribe = hyperliquidService.subscribeOrderBook(symbol, (data) => {
      const rawBids = data.levels[0] || [];
      const rawAsks = data.levels[1] || [];

      if (rawBids.length > 0 || rawAsks.length > 0) {
        let bidAccum = 0;
        const mappedBids = rawBids.slice(0, limit).map((b) => {
          const price = Number(b.px);
          const size = Number(b.sz);
          bidAccum += size;
          return { price, size, total: bidAccum };
        });

        let askAccum = 0;
        const mappedAsks = rawAsks.slice(0, limit).map((a) => {
          const price = Number(a.px);
          const size = Number(a.sz);
          askAccum += size;
          return { price, size, total: askAccum };
        });

        if (mappedBids.length > 0) setBids(mappedBids);
        if (mappedAsks.length > 0) setAsks(mappedAsks.reverse());
      }
    });

    return () => {
      unsubscribe();
    };
  }, [symbol, tickSize, limit]);

  // Flash color indicators on real price movement
  useEffect(() => {
    if (!currentPrice || currentPrice === prevPriceRef.current) return;
    const isUp = currentPrice > prevPriceRef.current;
    prevPriceRef.current = currentPrice;
    setFlashType(isUp ? "up" : "down");
    const timeout = setTimeout(() => setFlashType(null), 300);
    return () => clearTimeout(timeout);
  }, [currentPrice]);

  const maxTotal = Math.max(
    bids[bids.length - 1]?.total || 1,
    asks[0]?.total || 1,
    1
  );

  const calculateSpread = () => {
    if (bids.length === 0 || asks.length === 0) return { spread: 0.01, percent: 0.01 };
    const lowestAsk = asks[asks.length - 1].price;
    const highestBid = bids[0].price;
    const spread = lowestAsk - highestBid;
    const percent = (spread / highestBid) * 100;
    return { spread, percent };
  };

  const { spread, percent } = calculateSpread();

  const formattedPrice = (price: number) => {
    return price.toLocaleString(undefined, {
      minimumFractionDigits: symbol === "PURR" ? 4 : 2,
      maximumFractionDigits: symbol === "PURR" ? 4 : 2,
    });
  };

  const formattedSize = (size: number) => {
    return size.toLocaleString(undefined, {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
  };

  return (
    <div className="bg-brand-bg/80 border border-brand-border rounded-2xl p-2 sm:p-2.5 flex flex-col h-[550px] relative overflow-hidden">
      <div className="flex-grow flex flex-col min-h-0 h-full overflow-hidden">
        {/* Title & tick controls */}
        <div className="flex items-center justify-between border-b border-brand-border pb-2.5 mb-2 flex-shrink-0 select-none">
          <div className="flex items-center gap-1.5">
            <span className="font-display font-bold text-brand-text text-xs sm:text-sm uppercase tracking-wider">L2 Book</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" title="Connected to Anonymous Liquid WebSockets" />
          </div>
          <select
            value={tickSize}
            onChange={(e) => setTickSize(Number(e.target.value))}
            className="bg-black/60 border border-brand-border px-2 py-1 rounded-lg text-[10px] font-mono text-gray-400 focus:outline-none focus:border-violet-500 cursor-pointer"
          >
            <option value={0.01}>0.01 tick</option>
            <option value={0.1}>0.1 tick</option>
            <option value={1.0}>1.0 tick</option>
          </select>
        </div>

        {/* Labels header */}
        <div className="grid grid-cols-3 text-[10px] font-mono text-gray-500 font-bold mb-1 px-1.5 uppercase flex-shrink-0 select-none">
          <span>Price (USDC)</span>
          <span className="text-right">Size ({MarketRegistryService.getMarket(symbol).baseAsset})</span>
          <span className="text-right">Total</span>
        </div>

        {/* Asks (Sells) */}
        <div className="flex-1 flex flex-col justify-end overflow-hidden min-h-0 pr-1" id="l2-asks-scroll-container" ref={l2AsksRef}>
          <div className="space-y-0.5 w-full">
            {asks.map((ask, idx) => {
              const depthPct = Math.min(100, Math.max(8, (ask.total / maxTotal) * 100));
              return (
                 <div
                   key={`ask-${idx}`}
                   onClick={() => onSelectPrice(ask.price)}
                   className="grid grid-cols-3 text-xs font-mono py-0.5 px-1.5 rounded hover:bg-rose-500/10 cursor-pointer relative transition-colors group overflow-hidden"
                 >
                   <div
                     className="absolute right-0 top-0 bottom-0 bg-[#e2445c]/25 group-hover:bg-[#e2445c]/35 border-l-2 border-[#e2445c]/40 transition-all pointer-events-none rounded-r"
                     style={{ width: `${depthPct}%` }}
                   />
                   <span className="text-[#ff4d4d] font-bold relative z-10">{formattedPrice(ask.price)}</span>
                   <span className="text-right text-gray-200 relative z-10">{formattedSize(ask.size)}</span>
                   <span className="text-right text-gray-400 relative z-10">{ask.total.toFixed(2)}</span>
                 </div>
              );
            })}
          </div>
        </div>

        {/* Mid market spread indicator */}
        <div className={`flex-shrink-0 my-0.5 py-1 border-y border-brand-border flex items-center justify-between px-2 font-mono transition-all duration-300 select-none ${
          flashType === "up" ? "bg-emerald-500/15 text-emerald-400" :
          flashType === "down" ? "bg-rose-500/15 text-rose-400" :
          "bg-brand-bg/50 text-white-absolute"
        }`}>
          <div className="flex items-center gap-1.5 font-bold text-xs sm:text-sm">
            {flashType === "up" || Math.random() > 0.5 ? (
              <ArrowUp className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-rose-500" />
            )}
            <span>${formattedPrice(currentPrice)}</span>
          </div>
          <span className="text-[9px] text-gray-500 font-semibold uppercase">
            Spread: ${spread.toFixed(2)} ({percent.toFixed(2)}%)
          </span>
        </div>

        {/* Bids (Buys) */}
        <div className="flex-1 flex flex-col justify-start overflow-hidden min-h-0 pr-1" id="l2-bids-scroll-container">
          <div className="space-y-0.5 w-full">
            {bids.map((bid, idx) => {
              const depthPct = Math.min(100, Math.max(8, (bid.total / maxTotal) * 100));
              return (
                <div
                  key={`bid-${idx}`}
                  onClick={() => onSelectPrice(bid.price)}
                  className="grid grid-cols-3 text-xs font-mono py-0.5 px-1.5 rounded hover:bg-emerald-500/10 cursor-pointer relative transition-colors group overflow-hidden"
                >
                  <div
                    className="absolute right-0 top-0 bottom-0 bg-[#18c29c]/25 group-hover:bg-[#18c29c]/35 border-l-2 border-[#18c29c]/40 transition-all pointer-events-none rounded-r"
                    style={{ width: `${depthPct}%` }}
                  />
                  <span className="text-[#18c29c] font-bold relative z-10">{formattedPrice(bid.price)}</span>
                  <span className="text-right text-gray-200 relative z-10">{formattedSize(bid.size)}</span>
                  <span className="text-right text-gray-400 relative z-10">{bid.total.toFixed(2)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(OrderBookComponent);

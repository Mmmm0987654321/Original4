/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, AlertCircle, ChevronDown } from "lucide-react";
import { Position } from "../../types";
import { tradingEngine } from "../../lib/tradingEngine";

interface ClosePositionModalProps {
  position: Position;
  onClose: () => void;
  onConfirmSuccess?: () => void;
}

export default function ClosePositionModal({
  position,
  onClose,
  onConfirmSuccess,
}: ClosePositionModalProps) {
  const [orderType, setOrderType] = useState<"MARKET" | "LIMIT">("MARKET");
  const [limitPrice, setLimitPrice] = useState<string>(position.markPrice.toFixed(1));
  const [percent, setPercent] = useState<number>(100);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sync limitPrice with live mark price initially when switching to Limit order
  useEffect(() => {
    if (orderType === "LIMIT") {
      setLimitPrice(position.markPrice.toFixed(1));
    }
  }, [orderType, position.markPrice]);

  // Handle outside clicks to close the Order Type custom dropdown
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handlePercentChange = (val: number) => {
    setPercent(Math.max(1, Math.min(100, val)));
  };

  // Live calculations based on percentage selection
  const closingSize = position.size * (percent / 100);
  const estimatedPnl = position.unrealizedPnl * (percent / 100);
  const closedMargin = position.margin * (percent / 100);
  const estReceive = Math.max(0, closedMargin + estimatedPnl);
  
  // Use either custom limit price or current mark price to estimate fees
  const priceToUse = orderType === "LIMIT" ? parseFloat(limitPrice) || position.markPrice : position.markPrice;
  const valueUSD = closingSize * priceToUse;
  const tradingFee = valueUSD * 0.00025; // 0.025% builder fee rate

  const handleConfirmClose = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      if (orderType === "MARKET") {
        // Execute immediate market close
        const res = await tradingEngine.closePosition(position.id, position.markPrice, closingSize);
        if (res.status === "success") {
          window.dispatchEvent(new CustomEvent("trading-notification", {
            detail: {
              title: "Position Closed Successfully",
              description: res.message,
              type: "success"
            }
          }));
          if (onConfirmSuccess) onConfirmSuccess();
          onClose();
        } else {
          setErrorMsg(res.message);
          window.dispatchEvent(new CustomEvent("trading-notification", {
            detail: {
              title: "Close Position Failed",
              description: res.message,
              type: "error"
            }
          }));
        }
      } else {
        // Limit Close: place a Reduce-Only Limit Order
        const targetLimitPrice = parseFloat(limitPrice);
        if (isNaN(targetLimitPrice) || targetLimitPrice <= 0) {
          setErrorMsg("Please enter a valid target limit price.");
          setIsSubmitting(false);
          return;
        }

        const isSpotPosition = Boolean(position.isSpot || position.symbol?.endsWith("-SPOT"));

        const res = await tradingEngine.placeOrder({
          symbol: position.symbol,
          side: position.type === "LONG" ? "SELL" : "BUY",
          size: closingSize,
          price: targetLimitPrice,
          isSpot: isSpotPosition,
          reduceOnly: !isSpotPosition,
          leverage: position.leverage,
          orderType: "LIMIT"
        });

        if (res.status === "success") {
          window.dispatchEvent(new CustomEvent("trading-notification", {
            detail: {
              title: "Limit Order Placed",
              description: `A Reduce-Only limit order of ${closingSize.toFixed(4)} ${position.symbol} was placed at $${targetLimitPrice.toLocaleString()}.`,
              type: "success"
            }
          }));
          if (onConfirmSuccess) onConfirmSuccess();
          onClose();
        } else {
          setErrorMsg(res.message);
          window.dispatchEvent(new CustomEvent("trading-notification", {
            detail: {
              title: "Limit Close Failed",
              description: res.message,
              type: "error"
            }
          }));
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Sleek Backdrop with light opacity & blur so we can see page below */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-[#07080e]/65 backdrop-blur-[1px]"
      />

      {/* Extremely Compact Main Content Container */}
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 350 }}
        className="relative w-full max-w-[340px] sm:max-w-[480px] md:max-w-[560px] lg:max-w-[620px] bg-[#0c0d12] border border-[#222533] rounded-xl shadow-2xl flex flex-col z-10 overflow-hidden"
      >
        {/* Header - Compact */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.02]">
          <div className="flex items-center gap-1">
            <span className="w-1 h-1 rounded-full bg-rose-500" />
            <h3 className="text-white font-extrabold text-xs">Close Position</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-gray-500 hover:text-white hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Content Container - Tight paddings & margins, zero scroll needed */}
        <div className="px-4 py-3 flex flex-col gap-2.5 font-mono text-left text-[11px] select-none">
          
          {/* Top Section Info Card - Extremely Compact Grid */}
          <div className="bg-[#12131b]/60 rounded-lg border border-[#222533]/50 p-2 flex flex-col gap-1">
            {/* Symbol & Badges */}
            <div className="flex items-center justify-between border-b border-white/[0.02] pb-1">
              <div className="flex items-center gap-1">
                <span className="font-extrabold text-white text-xs">{position.symbol}</span>
                <span className="text-[8px] text-gray-400 font-semibold px-1 bg-white/[0.02] rounded">
                  {position.leverage}x
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className={`px-1 rounded text-[8px] font-black tracking-wide ${
                  position.type === "LONG" 
                    ? "bg-emerald-500/15 text-emerald-400" 
                    : "bg-rose-500/15 text-rose-400"
                }`}>
                  {position.type}
                </span>
                <span className={`font-black text-[10px] ${position.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {position.unrealizedPnl >= 0 ? "+" : ""}{position.unrealizedPnlPercent.toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Entry / Mark Prices */}
            <div className="grid grid-cols-3 gap-0.5 text-[9px]">
              <div>
                <span className="text-gray-500 block text-[7px] uppercase tracking-wider">Entry</span>
                <span className="font-semibold text-gray-300">${position.entryPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
              </div>
              <div>
                <span className="text-gray-500 block text-[7px] uppercase tracking-wider">Mark (Live)</span>
                <span className="font-semibold text-white">${position.markPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 block text-[7px] uppercase tracking-wider">PnL</span>
                <span className={`font-bold ${position.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  ${position.unrealizedPnl.toFixed(1)}
                </span>
              </div>
            </div>
          </div>

          {/* Selector + Input row - Custom Compact Dropdown */}
          <div className="flex gap-2 items-end">
            {/* Custom Dropdown */}
            <div className="flex flex-col gap-1 w-20 shrink-0 relative" ref={dropdownRef}>
              <span className="text-[7px] text-gray-500 font-bold uppercase tracking-wider">Type</span>
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full bg-[#12131b] border border-[#222533] rounded-lg py-1 px-2 text-[10px] text-white font-bold flex items-center justify-between cursor-pointer hover:border-violet-500/50 transition-colors"
              >
                <span>{orderType}</span>
                <ChevronDown className="w-2.5 h-2.5 text-gray-500" />
              </button>

              <AnimatePresence>
                {isDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 3 }}
                    className="absolute z-20 left-0 right-0 top-[102%] bg-[#12131b] border border-[#222533] rounded-lg shadow-xl overflow-hidden mt-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOrderType("MARKET");
                        setIsDropdownOpen(false);
                      }}
                      className="w-full px-2 py-1 text-left text-[10px] font-bold text-gray-300 hover:bg-violet-500/10 hover:text-white transition-colors block cursor-pointer"
                    >
                      MARKET
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderType("LIMIT");
                        setIsDropdownOpen(false);
                      }}
                      className="w-full px-2 py-1 text-left text-[10px] font-bold text-gray-300 hover:bg-violet-500/10 hover:text-white transition-colors block cursor-pointer"
                    >
                      LIMIT
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Price Input - only rendered if Order Type is LIMIT */}
            <div className="flex-1 min-h-[34px]">
              <AnimatePresence initial={false}>
                {orderType === "LIMIT" ? (
                  <motion.div
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className="flex flex-col gap-0.5"
                  >
                    <span className="text-[7px] text-gray-500 font-bold uppercase tracking-wider">Limit Price</span>
                    <input
                      type="number"
                      step="any"
                      value={limitPrice}
                      onChange={(e) => setLimitPrice(e.target.value)}
                      className="w-full bg-[#12131b] border border-[#222533] rounded-lg py-0.5 px-2 text-[10px] font-semibold text-white focus:outline-none focus:border-violet-500 transition-colors"
                      placeholder="Price"
                    />
                  </motion.div>
                ) : (
                  <div className="flex flex-col gap-0.5 opacity-40">
                    <span className="text-[7px] text-gray-500 font-bold uppercase tracking-wider">Price</span>
                    <div className="bg-[#12131b]/50 border border-[#222533]/50 rounded-lg py-0.5 px-2 text-[10px] font-semibold text-gray-500">
                      Best Market Price
                    </div>
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Amount / Slider section */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between items-center text-[9px]">
              <span className="text-[7px] text-gray-500 font-bold uppercase tracking-wider">Amount</span>
              <span className="text-violet-400 font-bold">
                {percent}% (≈ {closingSize.toFixed(3)} {position.symbol})
              </span>
            </div>

            {/* Slider with Custom Points */}
            <div className="relative flex items-center px-1 py-1 select-none">
              <input
                type="range"
                min="1"
                max="100"
                value={percent}
                onChange={(e) => handlePercentChange(Number(e.target.value))}
                className="w-full h-1 bg-[#1c1d29] rounded-lg appearance-none cursor-pointer accent-violet-500 focus:outline-none"
              />
              <div className="absolute left-1 right-1 flex justify-between pointer-events-none">
                {[0, 25, 50, 75, 100].map((pt) => (
                  <div 
                    key={pt} 
                    className={`w-1 h-1 rounded-full border transition-all ${
                      percent >= pt 
                        ? "bg-violet-500 border-violet-400" 
                        : "bg-[#111218] border-gray-600"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-4 gap-1">
              {[25, 50, 75, 100].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePercentChange(p)}
                  className={`py-0.5 rounded text-[8px] font-black uppercase transition-all cursor-pointer ${
                    percent === p
                      ? "bg-violet-500/10 text-violet-400 border border-violet-500/30"
                      : "bg-[#12131b] text-gray-400 border border-[#222533] hover:text-white"
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>

          {/* Exactly the 4 lines requested */}
          <div className="bg-white/[0.01] rounded-lg border border-white/[0.02] p-1.5 text-[9px] flex flex-col gap-0.5">
            <div className="flex items-center justify-between text-gray-500">
              <span>Closing Amount:</span>
              <span className="font-bold text-gray-300">{closingSize.toFixed(3)} {position.symbol}</span>
            </div>
            <div className="flex items-center justify-between text-gray-500">
              <span>Estimated PNL:</span>
              <span className={`font-bold ${estimatedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {estimatedPnl >= 0 ? "+" : ""}${estimatedPnl.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-gray-500">
              <span>Trading Fee:</span>
              <span className="font-semibold text-rose-400/80">${tradingFee.toFixed(3)} USDC</span>
            </div>
            <div className="flex items-center justify-between text-gray-500">
              <span>Estimated Receive:</span>
              <span className="font-bold text-cyan-400">${estReceive.toFixed(2)} USDC</span>
            </div>
          </div>

          {/* Validation Warning / Error */}
          {errorMsg && (
            <div className="bg-rose-500/10 border border-rose-500/20 rounded-md p-1.5 flex gap-1 text-rose-400 text-[9px] items-start leading-tight">
              <AlertCircle className="w-3 h-3 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Confirm Action Button Row (Side-by-Side) */}
          <div className="flex gap-2 mt-0.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-1.5 px-3 rounded-lg border border-[#222533] text-gray-400 font-bold text-[9px] uppercase tracking-wider hover:text-white hover:bg-white/[0.01] transition-all cursor-pointer text-center select-none"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmClose}
              disabled={isSubmitting}
              className="flex-1 py-1.5 px-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black text-[9px] uppercase tracking-wider rounded-lg shadow-lg transition-all cursor-pointer text-center select-none active:scale-98"
            >
              {isSubmitting ? "Close..." : orderType === "MARKET" ? "Confirm" : "Confirm Limit"}
            </button>
          </div>

        </div>
      </motion.div>
    </div>
  );
}

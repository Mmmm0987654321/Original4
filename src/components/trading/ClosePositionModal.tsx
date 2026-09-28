/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { X, AlertCircle, ChevronDown, HelpCircle, Loader2 } from "lucide-react";
import { Position } from "../../types";

interface ClosePositionModalProps {
  position: Position;
  onClose: () => void;
  onConfirmSuccess?: (position: Position) => Promise<void> | void;
  onConfirmClose?: (position: Position) => Promise<void> | void;
}

export default function ClosePositionModal({
  position,
  onClose,
  onConfirmSuccess,
  onConfirmClose,
}: ClosePositionModalProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [closePercent, setClosePercent] = useState<number>(100);

  const closeFraction = Math.max(0.01, Math.min(1, closePercent / 100));
  const closingSize = position.size * closeFraction;
  const estimatedPnl = position.unrealizedPnl * closeFraction;
  const closedMargin = (position.margin || (position.size * position.entryPrice / (position.leverage || 1))) * closeFraction;
  const estReceive = Math.max(0, closedMargin + estimatedPnl);

  const cleanSym = (position.symbol || "").replace("-PERP", "").replace("-SPOT", "").replace("-USDC", "").toUpperCase();
  
  let tokenBg = "bg-blue-500/20 border-blue-500/40 text-blue-400";
  let tokenChar = cleanSym.slice(0, 1) || "•";
  if (cleanSym === "BTC") {
    tokenBg = "bg-[#f7931a] text-white";
    tokenChar = "₿";
  } else if (cleanSym === "ETH") {
    tokenBg = "bg-[#627eea] text-white";
    tokenChar = "Ξ";
  } else if (cleanSym === "SOL") {
    tokenBg = "bg-[#9945ff] text-white";
    tokenChar = "S";
  } else if (cleanSym === "XRP") {
    tokenBg = "bg-[#23292f] border-slate-500 text-white";
    tokenChar = "✕";
  }

  const handleConfirmClose = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const positionToClose: Position = {
        ...position,
        size: closingSize,
        rawSzi: position.rawSzi 
          ? (parseFloat(position.rawSzi) * closeFraction).toString() 
          : position.rawSzi,
      };

      if (onConfirmClose) {
        await onConfirmClose(positionToClose);
      } else if (onConfirmSuccess) {
        await onConfirmSuccess(positionToClose);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLong = position.type === "LONG";
  const displayLeverage = Number.isFinite(position.leverage) && position.leverage > 0 ? `${position.leverage}x` : "--";
  const marginModeStr = position.marginType === 'isolated' ? 'Isolated' : 'Cross';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 select-none">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-[#070b14]/75 backdrop-blur-sm"
      />

      {/* Main Content Modal Container */}
      <motion.div
        initial={{ scale: 0.94, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0, y: 8 }}
        transition={{ type: "spring", damping: 26, stiffness: 360 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[440px] bg-[#0c1424] border border-[#1b2a45] rounded-3xl p-5 sm:p-6 shadow-[0_25px_60px_rgba(0,0,0,0.85),0_0_35px_rgba(16,185,129,0.06)] z-10 flex flex-col gap-4 text-slate-100 max-h-[92vh] overflow-y-auto scrollbar-none"
      >
        {/* Drag handle */}
        <div className="w-12 h-1 rounded-full bg-slate-600/40 mx-auto -mt-1" />

        {/* Top Header */}
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-xl font-bold text-white tracking-tight">Close Position</h3>
            <p className="text-xs text-slate-400 mt-0.5 font-normal">Close your position at the current market price</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#162238] border border-[#233554] text-slate-400 hover:text-white hover:bg-[#1f2f4c] hover:border-blue-400/40 transition-all flex items-center justify-center cursor-pointer shadow-sm active:scale-95 shrink-0"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Position Summary Card */}
        <div className="bg-gradient-to-b from-[#112433]/90 to-[#0c1926]/90 border border-emerald-500/25 rounded-2xl p-4 flex flex-col gap-3 shadow-[0_0_20px_rgba(16,185,129,0.08)]">
          {/* Top Row of Card */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shadow-md shrink-0 ${tokenBg}`}>
                {tokenChar}
              </div>
              <span className="font-extrabold text-white text-base tracking-tight">{cleanSym || position.symbol}</span>
              <span className="bg-[#182736] border border-slate-600/30 text-slate-300 text-[11px] font-semibold px-2 py-0.5 rounded-md">
                {marginModeStr} {displayLeverage}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-black tracking-wider ${
                isLong 
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" 
                  : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
              }`}>
                {position.type}
              </span>
              <span className={`font-bold text-base font-mono ${position.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {position.unrealizedPnl >= 0 ? "+" : ""}{position.unrealizedPnlPercent.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Bottom 3-Col Stats in Card */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] font-mono">
            <div>
              <span className="text-slate-400 block text-[9px] font-bold uppercase tracking-wider">Entry Price</span>
              <span className="font-bold text-white text-xs sm:text-[13px]">
                ${position.entryPrice.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9px] font-bold uppercase tracking-wider">Mark Price (Live)</span>
              <span className="font-bold text-white text-xs sm:text-[13px]">
                {Number.isFinite(position.markPrice) && position.markPrice > 0
                  ? `$${position.markPrice.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}`
                  : "--"}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[9px] font-bold uppercase tracking-wider">PnL</span>
              <span className={`font-bold text-xs sm:text-[13px] ${position.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {position.unrealizedPnl >= 0 ? "+$" : "-$"}{Math.abs(position.unrealizedPnl).toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Order Type & Execution Price Form Fields */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
              Order Type
            </label>
            <div className="bg-[#101827] border border-[#1e2d46] rounded-xl py-2.5 px-3 flex items-center justify-between text-xs sm:text-sm font-bold text-white shadow-inner">
              <span>Market</span>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
              Execution Price
            </label>
            <div className="bg-[#101827]/70 border border-[#1e2d46]/70 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-medium text-slate-400 truncate shadow-inner">
              Best Available Market Price
            </div>
          </div>
        </div>

        {/* Closing Size Slider & Percentage Shortcuts */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              Closing Size
            </span>
            <span className="text-emerald-400 font-bold text-xs font-mono">
              {closePercent}% ({closingSize.toLocaleString(undefined, { maximumFractionDigits: 5 })} {cleanSym || position.symbol})
            </span>
          </div>

          {/* Interactive Range Slider */}
          <div className="relative py-1">
            <input
              type="range"
              min="1"
              max="100"
              value={closePercent}
              onChange={(e) => setClosePercent(Number(e.target.value))}
              className="w-full h-2 bg-[#17253b] rounded-full appearance-none cursor-pointer accent-emerald-400 transition-all"
            />
          </div>

          {/* Shortcut Buttons 25%, 50%, 75%, 100% */}
          <div className="grid grid-cols-4 gap-2">
            {[25, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setClosePercent(pct)}
                className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  closePercent === pct
                    ? "bg-emerald-500/20 border-emerald-400/90 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                    : "bg-[#111928] hover:bg-[#162236] border-[#1e2c44] text-slate-300"
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        {/* Summary Metric Area */}
        <div className="bg-[#101827]/90 border border-[#1d2a40] rounded-2xl p-3.5 sm:p-4 space-y-2 text-xs font-mono">
          <div className="flex items-center justify-between text-slate-300">
            <span>Closing Amount</span>
            <span className="font-bold text-white">
              {closingSize.toLocaleString(undefined, { maximumFractionDigits: 5 })} {cleanSym || position.symbol}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-300">
            <span>Estimated PNL</span>
            <span className={`font-bold ${estimatedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {estimatedPnl >= 0 ? "+" : ""}${estimatedPnl.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1">
              Trading Fee <HelpCircle className="w-3 h-3 text-slate-500" />
            </span>
            <span className="text-slate-400">Market taker rate</span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#1d2a40]">
            <span className="text-slate-300">Estimated Return</span>
            <span className="font-bold text-emerald-400 text-sm">
              ${estReceive.toFixed(2)} USDC
            </span>
          </div>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs flex items-start gap-2 text-left">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-snug text-[11px]">{errorMsg}</span>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="py-3.5 px-4 rounded-2xl border border-[#22314a] bg-[#111a2b] hover:bg-[#16233a] text-slate-200 font-bold text-xs sm:text-sm uppercase tracking-wider transition-all cursor-pointer text-center active:scale-[0.99]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmClose}
            disabled={isSubmitting}
            className="py-3.5 px-4 bg-gradient-to-r from-[#ff0055] to-[#ff2a6d] hover:from-[#ff1a66] hover:to-[#ff3d7a] text-white font-black text-xs sm:text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-rose-500/25 transition-all cursor-pointer text-center active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-1.5"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Closing...
              </>
            ) : (
              "Market Close"
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}


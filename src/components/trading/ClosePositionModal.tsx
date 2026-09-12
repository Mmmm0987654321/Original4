/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, AlertCircle, ChevronDown } from "lucide-react";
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

  // Full market close constants
  const closingSize = position.size;
  const estimatedPnl = position.unrealizedPnl;
  const closedMargin = position.margin;
  const estReceive = Math.max(0, closedMargin + estimatedPnl);

  const handleConfirmClose = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      if (onConfirmClose) {
        await onConfirmClose(position);
      } else if (onConfirmSuccess) {
        await onConfirmSuccess(position);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "An unexpected error occurred.");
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
                  {position.marginType === 'isolated' ? 'Isolated' : position.marginType === 'cross' ? 'Cross' : '--'} {Number.isFinite(position.leverage) && position.leverage > 0 ? `${position.leverage}x` : '--'}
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
                <span className="font-semibold text-white">
                  {Number.isFinite(position.markPrice) && position.markPrice > 0
                    ? `$${position.markPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}`
                    : "--"}
                </span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 block text-[7px] uppercase tracking-wider">PnL</span>
                <span className={`font-bold ${position.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  ${position.unrealizedPnl.toFixed(1)}
                </span>
              </div>
            </div>
          </div>

          {/* Market Execution Badge */}
          <div className="flex gap-2 items-center">
            <div className="flex flex-col gap-0.5 w-24 shrink-0">
              <span className="text-[7px] text-gray-500 font-bold uppercase tracking-wider">Type</span>
              <div className="bg-[#12131b] border border-[#222533] rounded-lg py-1 px-2 text-[10px] text-white font-bold text-center">
                MARKET
              </div>
            </div>
            <div className="flex-1 flex flex-col gap-0.5 opacity-60">
              <span className="text-[7px] text-gray-500 font-bold uppercase tracking-wider">Execution Price</span>
              <div className="bg-[#12131b]/50 border border-[#222533]/50 rounded-lg py-1 px-2 text-[10px] font-semibold text-gray-400">
                Best Available Market Price
              </div>
            </div>
          </div>

          {/* Amount Summary */}
          <div className="flex justify-between items-center text-[10px] py-1 border-y border-white/[0.03]">
            <span className="text-[8px] text-gray-500 font-bold uppercase tracking-wider">Closing Size</span>
            <span className="text-violet-400 font-bold">
              100% ({closingSize} {position.symbol})
            </span>
          </div>

          {/* Metrics Summary */}
          <div className="bg-white/[0.01] rounded-lg border border-white/[0.02] p-2 text-[9px] flex flex-col gap-1">
            <div className="flex items-center justify-between text-gray-400">
              <span>Closing Amount:</span>
              <span className="font-bold text-gray-200">{closingSize} {position.symbol}</span>
            </div>
            <div className="flex items-center justify-between text-gray-400">
              <span>Estimated PNL:</span>
              <span className={`font-bold ${estimatedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {estimatedPnl >= 0 ? "+" : ""}${estimatedPnl.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-gray-400">
              <span>Trading Fee:</span>
              <span className="font-semibold text-gray-500">Market taker rate</span>
            </div>
            <div className="flex items-center justify-between text-gray-400 pt-0.5 border-t border-white/[0.02]">
              <span>Estimated Return:</span>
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

          {/* Confirm Action Button Row */}
          <div className="flex gap-2 mt-0.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-2 px-3 rounded-lg border border-[#222533] text-gray-400 font-bold text-[10px] uppercase tracking-wider hover:text-white hover:bg-white/[0.01] transition-all cursor-pointer text-center select-none"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmClose}
              disabled={isSubmitting}
              className="flex-1 py-2 px-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-[10px] uppercase tracking-wider rounded-lg shadow-lg transition-all cursor-pointer text-center select-none active:scale-98 disabled:opacity-50"
            >
              {isSubmitting ? "Closing..." : "Market Close"}
            </button>
          </div>

        </div>
      </motion.div>
    </div>
  );
}

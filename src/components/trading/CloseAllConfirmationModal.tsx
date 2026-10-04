/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { X, AlertTriangle } from "lucide-react";

interface CloseAllConfirmationModalProps {
  action?: "close_positions" | "cancel_orders" | "close_spot" | "close_all_spot";
  symbol?: string;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
}

export default function CloseAllConfirmationModal({
  action = "close_positions",
  symbol,
  onClose,
  onConfirm,
}: CloseAllConfirmationModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isCancelOrders = action === "cancel_orders";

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

      {/* Compact Center Modal Container */}
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 350 }}
        className="relative w-full max-w-[340px] sm:max-w-[480px] md:max-w-[560px] lg:max-w-[620px] bg-brand-bg border border-brand-border rounded-xl shadow-2xl flex flex-col z-10 overflow-hidden"
      >
        {/* Header - Extremely Compact */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-brand-divider/30">
          <span className="text-[8px] text-brand-muted font-bold uppercase tracking-wider">Warning</span>
          <button
            onClick={onClose}
            className="p-1 rounded text-brand-muted hover:text-brand-text hover:bg-brand-overlay-normal transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Content Container - Compact & Sleek */}
        <div className="px-4 py-3.5 flex flex-col items-center text-center gap-3 font-mono select-none">
          
          {/* Yellow Exclamation Circle Mark */}
          <div className="w-10 h-10 rounded-full border-2 border-amber-500 flex items-center justify-center bg-amber-500/10">
            <AlertTriangle className="w-5 h-5 text-amber-500" strokeWidth={2.5} />
          </div>

          {/* Title */}
          <h3 className="text-brand-text font-black text-xs md:text-sm tracking-tight uppercase">
            {action === "close_spot"
              ? `Close ${symbol || ""} Spot?`
              : action === "close_all_spot"
              ? "Close All Spot Positions"
              : isCancelOrders
              ? "Cancel all orders?"
              : "Close All Positions"}
          </h3>

          {/* Description Section */}
          {action === "close_spot" ? (
            <div className="text-left w-full text-[9px] leading-relaxed text-brand-sub bg-brand-surface border border-brand-border p-2 rounded-lg flex flex-col gap-1">
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>Available {symbol} spot balance will be sold at market price.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>Balance currently held by open orders is not included.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>This action cannot be undone.</span>
              </div>
            </div>
          ) : action === "close_all_spot" ? (
            <div className="text-left w-full text-[9px] leading-relaxed text-brand-sub bg-brand-surface border border-brand-border p-2 rounded-lg flex flex-col gap-1">
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>All eligible available spot assets will be sold at market price.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>USDC will not be sold.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>Balance held by open orders will remain untouched.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>Unsellable dust/minimum-lot balances will be skipped.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>Perpetual positions are unaffected.</span>
              </div>
            </div>
          ) : isCancelOrders ? (
            <div className="text-center w-full text-[10px] leading-relaxed text-brand-sub bg-brand-surface border border-brand-border p-2.5 rounded-lg flex flex-col items-center justify-center">
              <span>This will cancel every open order</span>
            </div>
          ) : (
            <div className="text-left w-full text-[9px] leading-relaxed text-brand-sub bg-brand-surface border border-brand-border p-2 rounded-lg flex flex-col gap-1">
              <p className="text-brand-muted font-bold mb-1 text-center">
                Agar aap Confirm karte hain:
              </p>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>All open perpetual positions market price par close hongi.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>Spot balance/assets unaffected rahenge.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-amber-500 font-black">•</span>
                <span>Wallet funds bilkul safe rahenge.</span>
              </div>
            </div>
          )}

          {/* Danger notice text */}
          <p className="text-[9px] text-rose-500/90 font-black uppercase tracking-wider animate-pulse">
            This action cannot be undone.
          </p>

          {/* Action Buttons (Side-by-Side) */}
          <div className="flex gap-2 w-full mt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-1.5 px-3 rounded-lg border border-brand-border bg-brand-surface text-brand-sub font-bold text-[9px] uppercase tracking-wider hover:text-brand-text hover:bg-brand-overlay-normal transition-all cursor-pointer text-center select-none"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="flex-1 py-1.5 px-3 bg-amber-500 text-neutral-950 hover:bg-amber-400 font-black text-[9px] uppercase tracking-wider rounded-lg shadow-lg hover:shadow-amber-500/5 transition-all cursor-pointer text-center select-none active:scale-98"
            >
              {isSubmitting
                ? "Executing..."
                : action === "close_spot"
                ? "Close"
                : action === "close_all_spot"
                ? "Close All Spot"
                : isCancelOrders
                ? "Cancel All"
                : "Confirm"}
            </button>
          </div>

        </div>
      </motion.div>
    </div>
  );
}

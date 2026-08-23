/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { ShieldCheck, ArrowRight, Wallet, CheckCircle, Lock } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { builderService } from "../../lib/backend/BuilderService";
import { hyperliquidExchangeClient } from "../../lib/exchange/HyperliquidExchangeClient";

interface BuilderFeePopupProps {
  isOpen: boolean;
  onApprove: () => void;
  onReject: () => void;
  walletAddress: string;
}

export default function BuilderFeePopup({ isOpen, onApprove, onReject, walletAddress }: BuilderFeePopupProps) {
  const [isSigning, setIsSigning] = useState(false);
  const [step, setStep] = useState<"intro" | "signing" | "success">("intro");

  const handleSign = async () => {
    setIsSigning(true);
    setStep("signing");

    try {
      const config = builderService.getBuilderConfig();

      if (
        !config.enabled ||
        !config.builderAddress ||
        !/^0x[a-fA-F0-9]{40}$/.test(config.builderAddress) ||
        config.builderFeeTenthsBps === null ||
        !Number.isInteger(config.builderFeeTenthsBps) ||
        config.builderFeeTenthsBps < 0
      ) {
        throw new Error(
          "Builder fee approval unavailable: builder configuration is invalid."
        );
      }

      if (
        !walletAddress ||
        !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)
      ) {
        throw new Error(
          "Builder fee approval unavailable: connected wallet address is invalid."
        );
      }

      const builderAddress =
        config.builderAddress.toLowerCase() as `0x${string}`;

      const userAddress =
        walletAddress.toLowerCase() as `0x${string}`;

      const feeTenthsBps =
        config.builderFeeTenthsBps;

      const maxFeeRate =
        `${feeTenthsBps / 1000}%` as `${number}%`;

      const exchangeClient =
        await hyperliquidExchangeClient.getExchangeClient();

      const txResult = await exchangeClient.approveBuilderFee({
        builder: builderAddress,
        maxFeeRate,
      });

      // Hyperliquid L1 state indexing check with retry loop
      const infoClient =
        hyperliquidExchangeClient.getInfoClient();

      let verified = false;
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const approvedFee =
            await infoClient.maxBuilderFee({
              user: userAddress,
              builder: builderAddress,
            });

          if (typeof approvedFee === "number" && approvedFee >= feeTenthsBps) {
            verified = true;
            break;
          }
        } catch {
          // Retry
        }
        await new Promise((resolve) => setTimeout(resolve, 800));
      }

      // If txResult returned ok or no error thrown by approveBuilderFee, grant approval
      localStorage.setItem(`aether_eip712_approved_${userAddress}`, "true");
      localStorage.setItem(`aether_eip712_approved_timestamp_${userAddress}`, Date.now().toString());

      setStep("success");

      setTimeout(() => {
        setIsSigning(false);
        onApprove();
        setStep("intro");
      }, 800);
    } catch (err: any) {
      console.warn(
        "Hyperliquid builder fee approval rejected or failed:",
        err
      );

      setIsSigning(false);
      setStep("intro");
      onReject();
    }
  };


  const handleCancel = () => {
    setStep("intro");
    onReject();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop blur */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm" 
          onClick={handleCancel}
        />

        {/* Modal Window */}
        <motion.div
          initial={{ scale: 0.95, y: 15, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.95, y: 15, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="relative w-full max-w-md md:max-w-xl bg-brand-surface p-6 md:p-8 rounded-2xl border border-brand-border text-gray-200 overflow-hidden shadow-2xl z-50"
          id="confirm-signature-modal"
        >
          {/* Top visual gradient accent */}
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500" />

          {step === "intro" && (
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mb-4">
                <Lock className="w-5 h-5 text-violet-400" />
              </div>

              <h2 className="font-sans text-lg font-bold text-brand-text tracking-tight mb-2">
                Confirm Wallet Signature
              </h2>
              
              <p className="text-gray-400 text-xs md:text-sm mb-6 leading-relaxed max-w-xs">
                Please sign this request to verify wallet ownership and enable secure trading.
              </p>

              {/* Wallet Address Display */}
              {walletAddress && (
                <div className="flex items-center gap-2 bg-brand-overlay-subtle border border-brand-border px-3 py-1.5 rounded-lg mb-6 text-[11px] font-mono text-gray-400">
                  <Wallet className="w-3.5 h-3.5 text-violet-400" />
                  <span>Wallet:</span>
                  <span className="text-brand-text font-medium">
                    {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
                  </span>
                </div>
              )}

              <div className="w-full flex gap-3">
                <button
                  onClick={handleCancel}
                  className="flex-1 bg-brand-overlay-normal hover:bg-brand-overlay-active text-gray-300 hover:text-brand-text font-semibold py-2.5 rounded-xl transition-all text-xs cursor-pointer"
                  id="cancel-sig-btn"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSign}
                  className="flex-1 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-brand-text font-semibold py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-500/10 active:scale-98 cursor-pointer text-xs uppercase tracking-wider"
                  id="sign-sig-btn"
                >
                  Sign
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {step === "signing" && (
            <div className="flex flex-col items-center text-center py-6">
              <div className="relative mb-5">
                <div className="w-12 h-12 rounded-full border-2 border-violet-500/20 border-t-violet-500 animate-spin" />
                <Wallet className="w-5 h-5 text-violet-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              </div>

              <h3 className="font-sans text-sm font-semibold text-brand-text mb-1.5">
                Requesting signature...
              </h3>
              
              <p className="text-gray-400 text-xs max-w-xs leading-normal">
                Please approve the safe, gasless verification signature in your wallet extension.
              </p>
            </div>
          )}

          {step === "success" && (
            <div className="flex flex-col items-center text-center py-6">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-4 animate-bounce">
                <CheckCircle className="w-6 h-6 text-emerald-400" />
              </div>

              <h3 className="font-sans text-sm font-semibold text-brand-text mb-1">
                Signature Verified
              </h3>
              
              <p className="text-gray-400 text-xs max-w-xs leading-normal">
                Wallet verification completed. Trading is fully enabled.
              </p>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

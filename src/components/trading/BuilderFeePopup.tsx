/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Loader2, AlertCircle, ShieldCheck, Zap, Layers, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  inspectSeamlessSetupStatus,
  markTradingSetupComplete,
  runSeamlessSetupStepwise,
  type Eip1193Provider,
  type SeamlessStepId,
} from "../../lib/hyperliquid";
import {
  isHlSigningChainError,
  isWalletUserRejectedRequest,
} from "../../lib/hlWalletChain";
import { onVisibilityStateChange } from "../../lib/appVisibility";

export interface BuilderFeePopupProps {
  isOpen: boolean;

  /**
   * Authenticated SIWE trading/master wallet address.
   */
  tradingAddress: `0x${string}`;

  /**
   * Address currently connected through Reown/AppKit.
   */
  connectedAddress: string | null;

  /**
   * Resolve current real EIP-1193 wallet provider.
   * Must throw if the wallet session is unavailable.
   */
  getProvider: () => Promise<Eip1193Provider>;

  /**
   * Align external wallet to Hyperliquid signing network
   * before the first EIP-712 setup signature.
   */
  ensureSigningChain: () => Promise<void>;

  /**
   * User closes/dismisses setup.
   */
  onClose: () => void;

  /**
   * All setup requirements confirmed on-chain.
   */
  onComplete: () => void;

  /**
   * Parent keeps setup mounted while WalletConnect
   * request/confirmation is active.
   */
  onRunningChange?: (running: boolean) => void;
}

type StepUiState = "pending" | "signing" | "done";

const STEP_ORDER: SeamlessStepId[] = [
  "agent",
  "builderFee",
  "accountMode",
];

export default function BuilderFeePopup({
  isOpen,
  tradingAddress,
  connectedAddress,
  getProvider,
  ensureSigningChain,
  onClose,
  onComplete,
  onRunningChange,
}: BuilderFeePopupProps) {
  const [stepStates, setStepStates] = useState<Record<SeamlessStepId, StepUiState>>({
    agent: "pending",
    builderFee: "pending",
    accountMode: "pending",
  });

  const [inspecting, setInspecting] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSignedAny, setHasSignedAny] = useState(false);
  const [showAccountModeStep, setShowAccountModeStep] = useState(false);
  const [awaitingConfirm, setAwaitingConfirm] = useState(false);

  const cancelledRef = useRef(false);
  const runningRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const onRunningChangeRef = useRef(onRunningChange);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    onRunningChangeRef.current = onRunningChange;
  }, [onRunningChange]);

  useEffect(() => {
    if (awaitingConfirm) {
      onRunningChangeRef.current?.(true);
    }
  }, [awaitingConfirm]);

  const markStep = useCallback(
    (step: SeamlessStepId, state: StepUiState) => {
      setStepStates((prev) =>
        prev[step] === state
          ? prev
          : {
              ...prev,
              [step]: state,
            }
      );
    },
    []
  );

  const ownerMismatch =
    !!connectedAddress &&
    connectedAddress.toLowerCase() !== tradingAddress.toLowerCase();

  const applyStatusToUi = useCallback((status: { agent: boolean; builderFee: boolean; accountMode: boolean }) => {
    setStepStates((prev) => ({
      agent: status.agent ? "done" : prev.agent,
      builderFee: status.builderFee ? "done" : prev.builderFee,
      accountMode: status.accountMode ? "done" : prev.accountMode,
    }));
    setShowAccountModeStep((prev) => prev || !status.accountMode);
  }, []);

  // Initial inspect on open
  useEffect(() => {
    if (!isOpen) return;

    if (runningRef.current || awaitingConfirm) {
      return;
    }

    let aborted = false;

    cancelledRef.current = false;

    setError(null);
    setHasSignedAny(false);

    setStepStates({
      agent: "pending",
      builderFee: "pending",
      accountMode: "pending",
    });

    setShowAccountModeStep(false);
    setAwaitingConfirm(false);
    setInspecting(true);

    void (async () => {
      try {
        const status = await inspectSeamlessSetupStatus(tradingAddress);

        if (aborted || runningRef.current) {
          return;
        }

        setStepStates({
          agent: status.agent ? "done" : "pending",
          builderFee: status.builderFee ? "done" : "pending",
          accountMode: status.accountMode ? "done" : "pending",
        });

        setShowAccountModeStep(!status.accountMode);

        if (status.allComplete) {
          onCompleteRef.current();
        }
      } catch {
        // Source behavior:
        // inspection failure is non-fatal.
      } finally {
        if (!aborted) {
          setInspecting(false);
        }
      }
    })();

    return () => {
      aborted = true;
    };
  }, [isOpen, tradingAddress, awaitingConfirm]);

  // Auto confirm loop when awaiting confirmation on HL
  useEffect(() => {
    if (!isOpen || !awaitingConfirm) {
      return;
    }

    let stopped = false;

    const poll = async () => {
      try {
        const status = await inspectSeamlessSetupStatus(tradingAddress);

        if (stopped) return;

        applyStatusToUi(status);

        if (status.allComplete) {
          stopped = true;

          setAwaitingConfirm(false);
          setError(null);

          onRunningChangeRef.current?.(false);

          await markTradingSetupComplete().catch(() => {
            /* source intentionally ignores storage errors */
          });

          onCompleteRef.current();
        }
      } catch {
        // transient Hyperliquid/network error:
        // keep polling
      }
    };

    const interval = setInterval(() => {
      void poll();
    }, 3000);

    void poll();

    const unsubscribe = onVisibilityStateChange((visible) => {
      if (visible) {
        void poll();
      }
    });

    return () => {
      stopped = true;
      clearInterval(interval);
      unsubscribe();
    };
  }, [isOpen, awaitingConfirm, tradingAddress, applyStatusToUi]);

  const reconcileAfterWalletError = useCallback(async (): Promise<
    "complete" | "progress" | "none"
  > => {
    setAwaitingConfirm(true);
    setError(null);

    const baseline = await new Promise<Record<SeamlessStepId, StepUiState>>(
      (resolve) => {
        setStepStates((prev) => {
          resolve(prev);
          return prev;
        });
      }
    );

    const deadline = Date.now() + 10_000;

    let sawNewProgress = false;

    let last = await inspectSeamlessSetupStatus(tradingAddress).catch(
      () => null
    );

    while (!cancelledRef.current) {
      if (last) {
        applyStatusToUi(last);

        if (
          (last.agent && baseline.agent !== "done") ||
          (last.builderFee && baseline.builderFee !== "done") ||
          (last.accountMode && baseline.accountMode !== "done")
        ) {
          sawNewProgress = true;
        }

        if (last.allComplete) {
          setAwaitingConfirm(false);

          onRunningChangeRef.current?.(false);

          await markTradingSetupComplete().catch(() => {
            /* ignore */
          });

          onCompleteRef.current();

          return "complete";
        }
      }

      if (Date.now() >= deadline) {
        break;
      }

      await new Promise((r) => setTimeout(r, 1_500));

      last = await inspectSeamlessSetupStatus(tradingAddress).catch(
        () => last
      );
    }

    setAwaitingConfirm(false);

    if (!sawNewProgress) {
      onRunningChangeRef.current?.(false);
    }

    return sawNewProgress ? "progress" : "none";
  }, [tradingAddress, applyStatusToUi]);

  const handleRun = async () => {
    if (runningRef.current) return;

    if (ownerMismatch) {
      setError(
        "Connected wallet does not match your account. Reconnect the wallet you signed in with, then try again."
      );
      return;
    }

    cancelledRef.current = false;

    runningRef.current = true;
    setRunning(true);
    onRunningChangeRef.current?.(true);

    setError(null);

    let keepParentPinned = false;

    try {
      const provider = await getProvider();

      if (!cancelledRef.current) {
        await ensureSigningChain();
      }

      const result = await runSeamlessSetupStepwise({
        userWalletProvider: provider,
        userAddress: tradingAddress,
        confirmTimeoutMs: 60_000,
        isCancelled: () => cancelledRef.current,
        onStep: (step, phase) => {
          if (step === "accountMode") {
            setShowAccountModeStep(true);
          }

          if (phase === "signing") {
            setHasSignedAny(true);
            markStep(step, "signing");
          } else {
            markStep(step, "done");
          }
        },
      });

      if (result.confirmed || result.phase === "complete") {
        onCompleteRef.current();
      } else if (!cancelledRef.current && result.phase === "hl_confirm") {
        applyStatusToUi(result.status);
        setAwaitingConfirm(true);
        keepParentPinned = true;
      } else if (!cancelledRef.current) {
        applyStatusToUi(result.status);
        keepParentPinned = true;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);

      if (isWalletUserRejectedRequest(err) || /reject|denied|cancel/i.test(msg)) {
        if (msg === "__setup_cancelled__") {
          return;
        }
        setError("Signature declined. You can resume anytime.");
        return;
      }

      if (msg === "__approve_timeout__") {
        try {
          const status = await inspectSeamlessSetupStatus(tradingAddress);
          if (status) {
            applyStatusToUi(status);
            if (status.allComplete) {
              await markTradingSetupComplete().catch(() => {
                /* ignore */
              });
              onCompleteRef.current();
              return;
            }
            if (status.agent || status.builderFee) {
              keepParentPinned = true;
              return;
            }
          }
        } catch {
          /* ignore */
        }
        setError(
          "Your wallet didn't return the signature. If you already signed, tap continue. If a request is still loading in the wallet, dismiss it, then try again."
        );
        return;
      }

      if (isHlSigningChainError(err)) {
        setError(
          "Your wallet is on a different network than this request. Dismiss the failed prompt, then tap continue."
        );
        return;
      }

      // Other wallet error: reconcile first
      const recovered = await reconcileAfterWalletError();
      if (recovered === "complete" || cancelledRef.current) {
        return;
      }

      if (recovered === "progress") {
        keepParentPinned = true;
        return;
      }

      if (/session|expired|not ready|no active/i.test(msg)) {
        setError("Wallet session expired. Reconnect your wallet and try again.");
      } else {
        const cleanMsg = msg ? msg.replace(/0x[a-fA-F0-9]{64}/g, "[redacted]").trim() : "";
        setError(cleanMsg ? `Setup could not be completed: ${cleanMsg}` : "Setup could not be completed. Please try again.");
      }
    } finally {
      // Reset only still-signing steps without overwriting done steps
      setStepStates((prev) => ({
        agent: prev.agent === "signing" ? "pending" : prev.agent,
        builderFee: prev.builderFee === "signing" ? "pending" : prev.builderFee,
        accountMode: prev.accountMode === "signing" ? "pending" : prev.accountMode,
      }));

      runningRef.current = false;
      setRunning(false);

      if (!keepParentPinned && !cancelledRef.current) {
        onRunningChangeRef.current?.(false);
      } else if (keepParentPinned) {
        onRunningChangeRef.current?.(true);
      }
    }
  };

  const handleClose = () => {
    cancelledRef.current = true;
    runningRef.current = false;
    setRunning(false);
    onRunningChangeRef.current?.(false);
    onClose();
  };

  if (!isOpen) return null;

  const allDone =
    stepStates.agent === "done" &&
    stepStates.builderFee === "done" &&
    (!showAccountModeStep || stepStates.accountMode === "done");

  const visibleSteps = STEP_ORDER.filter(
    (step) => step !== "accountMode" || showAccountModeStep
  );

  const completedCount = visibleSteps.filter(
    (step) => stepStates[step] === "done"
  ).length;

  const currentStepIndex = visibleSteps.findIndex(
    (step) => stepStates[step] !== "done"
  );

  const currentStepNumber =
    currentStepIndex >= 0 ? currentStepIndex + 1 : visibleSteps.length;
  const totalSteps = visibleSteps.length;

  const anyStepSigning = STEP_ORDER.some(
    (step) => stepStates[step] === "signing"
  );

  const showButtonLoader =
    inspecting || awaitingConfirm || (running && !anyStepSigning);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
        {/* Backdrop blur */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          onClick={handleClose}
        />

        {/* Modal / Bottom Sheet Window */}
        <motion.div
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 28, stiffness: 320 }}
          className="relative w-full sm:max-w-md md:max-w-lg bg-brand-surface p-5 sm:p-6 md:p-8 rounded-t-3xl sm:rounded-2xl border-t sm:border border-brand-border text-gray-200 shadow-2xl z-50 max-h-[92vh] flex flex-col overflow-y-auto"
          id="confirm-signature-modal"
        >
          {/* Top visual gradient accent */}
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 rounded-t-3xl sm:rounded-t-2xl" />

          {/* Drag Handle Bar (Mobile Only) */}
          <div className="sm:hidden flex justify-center pb-2 pt-0.5">
            <div className="w-12 h-1.5 rounded-full bg-gray-600/50" />
          </div>

          {/* Close button */}
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-brand-overlay-normal transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-col">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-violet-400" />
              </div>
              <div className="flex-1 min-w-0 pr-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-sans text-base sm:text-lg font-bold text-brand-text tracking-tight">
                    Activate Trading
                  </h2>
                  <span className="text-[10px] font-mono font-bold text-violet-400 bg-violet-500/10 border border-violet-500/20 px-2 py-0.5 rounded-full shrink-0">
                    Step {currentStepNumber} of {totalSteps}
                  </span>
                </div>
                <p className="text-gray-400 text-xs leading-relaxed mt-0.5">
                  One-time signatures in your wallet. Non-custodial, pause or cancel anytime.
                </p>
              </div>
            </div>

            {/* Step Progress Bar */}
            <div className="w-full bg-brand-overlay-normal h-1.5 rounded-full overflow-hidden my-2.5 border border-brand-border/40">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300 rounded-full"
                style={{ width: `${(completedCount / totalSteps) * 100}%` }}
              />
            </div>

            {/* Error banner */}
            {error && (
              <div className="flex items-start gap-2.5 p-3 my-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="leading-snug">{error}</span>
              </div>
            )}

            {/* Owner mismatch warning */}
            {ownerMismatch && (
              <div className="flex items-start gap-2.5 p-3 my-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="leading-snug">
                  Connected wallet does not match your account. Reconnect the wallet you signed in with, then try again.
                </span>
              </div>
            )}

            {/* Step list with numbered badges & real-time states */}
            <div className="my-3 space-y-2.5">
              {visibleSteps.map((stepId, index) => {
                const state = stepStates[stepId];
                const stepNum = index + 1;
                const isAgent = stepId === "agent";
                const isFee = stepId === "builderFee";

                const title = isAgent
                  ? "Authorize trading agent"
                  : isFee
                  ? "Approve protocol fee"
                  : "Enable unified balance";

                const desc = isAgent
                  ? "Lets HideDex place your orders. Your funds never leave your wallet."
                  : isFee
                  ? "One-time builder-fee approval, capped at 0.1%."
                  : "Use one USDC balance across every market.";

                const isCurrent = currentStepIndex === index;

                return (
                  <div
                    key={stepId}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${
                      state === "done"
                        ? "bg-emerald-500/5 border-emerald-500/20 text-gray-300"
                        : state === "signing"
                        ? "bg-violet-500/10 border-violet-500/30 text-brand-text shadow-sm"
                        : isCurrent
                        ? "bg-brand-overlay-normal border-violet-500/30 text-gray-200 shadow-sm"
                        : "bg-brand-overlay-subtle border-brand-border/60 text-gray-400 opacity-70"
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {state === "done" ? (
                        <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      ) : state === "signing" ? (
                        <div className="w-6 h-6 rounded-full bg-violet-500/20 border border-violet-500/40 flex items-center justify-center text-violet-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        </div>
                      ) : (
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold ${
                          isCurrent
                            ? "bg-violet-500/20 border border-violet-500/40 text-violet-300"
                            : "bg-brand-overlay-normal border border-brand-border text-gray-500"
                        }`}>
                          {stepNum}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${
                          state === "done"
                            ? "text-emerald-400"
                            : state === "signing"
                            ? "text-violet-300"
                            : isCurrent
                            ? "text-brand-text"
                            : "text-gray-400"
                        }`}>
                          {title}
                        </span>
                        {state === "signing" && (
                          <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 animate-pulse">
                            Signing in wallet
                          </span>
                        )}
                        {state === "done" && (
                          <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Completed
                          </span>
                        )}
                        {state === "pending" && isCurrent && (
                          <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-0.5 rounded bg-brand-overlay-normal text-violet-400 border border-violet-500/20">
                            Next Up
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">
                        {desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {awaitingConfirm && (
              <div className="flex items-center justify-center gap-2 py-2 px-3 mb-3 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Confirming on Hyperliquid…</span>
              </div>
            )}

            {/* Action buttons */}
            <div className="w-full flex gap-3 mt-2 pt-1 pb-1 sm:pb-0">
              <button
                onClick={handleClose}
                className="flex-1 bg-brand-overlay-normal hover:bg-brand-overlay-active text-gray-300 hover:text-brand-text font-semibold py-3 sm:py-2.5 rounded-xl transition-all text-xs cursor-pointer"
                id="cancel-sig-btn"
              >
                Cancel
              </button>
              <button
                onClick={handleRun}
                disabled={running || inspecting || ownerMismatch || awaitingConfirm || allDone}
                className="flex-1 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-brand-text font-semibold py-3 sm:py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-500/10 active:scale-98 cursor-pointer text-xs uppercase tracking-wider"
                id="sign-sig-btn"
              >
                {showButtonLoader ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{awaitingConfirm ? "Confirming..." : "Processing in wallet..."}</span>
                  </>
                ) : allDone ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Setup Complete</span>
                  </>
                ) : (
                  <>
                    <span>Continue (Step {currentStepNumber} of {totalSteps})</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

import React, { useState } from 'react';
import { X, AlertCircle, LogOut, Wallet, Globe, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { WalletState } from '../../lib/web3';

interface WalletConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletState: WalletState;
  onConnect: () => Promise<void>;
  onConnectPrivy?: () => Promise<void> | void;
  onDisconnect: () => Promise<void> | void;
  isAwaitingSignature?: boolean;
  connecting?: boolean;
}

export const WalletConnectModal: React.FC<WalletConnectModalProps> = ({
  isOpen,
  onClose,
  walletState,
  onConnect,
  onConnectPrivy,
  onDisconnect,
  isAwaitingSignature = false,
  connecting = false,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [privyConnecting, setPrivyConnecting] = useState(false);

  if (!isOpen) return null;

  const displayError = errorMsg || walletState.error;

  const walletTypeDisplay =
    walletState.walletType === "Injected"
      ? "Privy Wallet"
      : walletState.walletType === "WalletConnect"
        ? "External Wallet"
        : walletState.walletType || "External Wallet";

  const handleOpenAppKit = async () => {
    setErrorMsg(null);
    try {
      await onConnect();
    } catch (err: any) {
      setErrorMsg(err?.message || "Connection failed");
    }
  };

  const handleOpenPrivy = async () => {
    setErrorMsg(null);
    if (!onConnectPrivy) return;
    setPrivyConnecting(true);
    try {
      await onConnectPrivy();
    } catch (err: any) {
      setErrorMsg(err?.message || "Privy connection failed");
    } finally {
      setPrivyConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setErrorMsg(null);
    setDisconnecting(true);
    try {
      await onDisconnect();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Disconnect failed");
    } finally {
      setDisconnecting(false);
    }
  };

  const isBusy = connecting || privyConnecting;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-sm bg-[#0e1726] border border-slate-800 p-6 rounded-2xl text-slate-100 shadow-2xl z-50 space-y-5 text-center">
        
        {/* HEADER */}
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Wallet className="w-4.5 h-4.5" />
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Connect Wallet
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {displayError && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs flex items-start gap-2 text-left">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-snug text-[11px]">{displayError}</span>
          </div>
        )}

        {/* ALREADY CONNECTED STATE */}
        {walletState.connected ? (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-3 text-left">
            <div className="space-y-1">
              <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Connected ({walletTypeDisplay})
              </span>
              <p className="text-xs font-mono text-white font-bold truncate">
                {walletState.address}
              </p>
            </div>
            <button
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="w-full py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-rose-500/30 disabled:opacity-50"
            >
              {disconnecting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Disconnecting...
                </>
              ) : (
                <>
                  <LogOut className="w-3.5 h-3.5" /> Disconnect Wallet
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {/* OPTION 1: PRIVY EMBEDDED ACCOUNT (EMAIL / SOCIAL) */}
            {onConnectPrivy && (
              <button
                onClick={handleOpenPrivy}
                disabled={isBusy}
                className="w-full py-3 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white font-bold text-sm rounded-xl shadow-lg shadow-violet-600/20 transition-all flex items-center gap-3 cursor-pointer border border-violet-400/30 active:scale-[0.99] disabled:opacity-50"
              >
                <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  {privyConnecting ? (
                    <Loader2 className="w-4 h-4 text-violet-200 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-violet-200" />
                  )}
                </div>
                <div className="text-left">
                  <span className="block text-sm font-bold leading-tight">
                    {privyConnecting ? "Opening Privy..." : "Continue with Privy"}
                  </span>
                  <span className="block text-[10px] text-violet-100 font-normal">
                    Email, Google, Social & Embedded Wallet
                  </span>
                </div>
              </button>
            )}

            {/* DIVIDER */}
            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-800" />
              <span className="flex-shrink mx-3 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                or
              </span>
              <div className="flex-grow border-t border-slate-800" />
            </div>

            {/* OPTION 2: WALLETCONNECT & EXTERNAL WALLETS (TRUST, METAMASK, OKX, ETC) */}
            <button
              onClick={handleOpenAppKit}
              disabled={isBusy}
              className="w-full py-3 px-4 bg-gradient-to-r from-sky-600 to-indigo-600 hover:brightness-110 text-white font-bold text-sm rounded-xl shadow-lg shadow-sky-600/20 transition-all flex items-center gap-3 cursor-pointer border border-sky-400/30 active:scale-[0.99] disabled:opacity-50"
            >
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                {connecting ? (
                  <Loader2 className="w-4 h-4 text-sky-200 animate-spin" />
                ) : (
                  <Globe className="w-4 h-4 text-sky-200 animate-pulse" />
                )}
              </div>
              <div className="text-left">
                <span className="block text-sm font-bold leading-tight">
                  {connecting ? "Connecting Wallet..." : "Connect External Wallet"}
                </span>
                <span className="block text-[10px] text-sky-100 font-normal">
                  Trust Wallet, MetaMask, OKX & 300+
                </span>
              </div>
            </button>

            {/* STATUS MESSAGE DURING CONNECTION */}
            {connecting && (
              <div className="p-3 bg-sky-500/10 border border-sky-500/20 text-sky-300 rounded-xl text-xs flex items-center gap-2 text-left animate-pulse">
                <Loader2 className="w-4 h-4 shrink-0 animate-spin text-sky-400" />
                <span className="leading-snug text-[11px]">
                  {isAwaitingSignature
                    ? "Confirm the sign-in request in your wallet"
                    : "Connecting Wallet..."}
                </span>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};





import React, { useState } from 'react';
import { X, AlertCircle, LogOut, Wallet, Globe, Monitor, Mail, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { WalletState } from '../../lib/web3';
import { appKit } from '../../lib/wagmi';

interface WalletConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletState: WalletState;
  onConnect: (walletType: any, isSimulated?: boolean, customAddr?: string) => Promise<any>;
  onDisconnect: () => void;
}

export const WalletConnectModal: React.FC<WalletConnectModalProps> = ({
  isOpen,
  onClose,
  walletState,
  onConnect,
  onDisconnect,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [readOnlyAddr, setReadOnlyAddr] = useState('');
  const [connecting, setConnecting] = useState(false);

  if (!isOpen) return null;

  const hasInjectedProvider = typeof window !== 'undefined' && !!(window as any).ethereum;

  const handleOpenAppKit = async () => {
    setErrorMsg(null);
    try {
      onClose();
      await appKit.open();
    } catch (err: any) {
      console.warn('AppKit modal error:', err);
      try {
        await onConnect('WalletConnect');
      } catch (wcErr: any) {
        setErrorMsg(wcErr?.message || 'Could not launch wallet modal.');
      }
    }
  };

  const handleDirectConnect = async (walletType: string) => {
    setErrorMsg(null);
    setConnecting(true);
    try {
      await onConnect(walletType as any);
      onClose();
    } catch (err: any) {
      console.warn('Direct connect error:', err);
      setErrorMsg(err?.message || 'Wallet connection was cancelled or rejected.');
    } finally {
      setConnecting(false);
    }
  };

  const handleEmailLogin = async () => {
    setErrorMsg(null);
    try {
      onClose();
      await appKit.open({ view: 'Connect' });
    } catch (err: any) {
      console.warn('Email login error:', err);
      setErrorMsg(err?.message || 'Could not launch email login.');
    }
  };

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

        {errorMsg && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs flex items-start gap-2 text-left">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-snug text-[11px]">{errorMsg}</span>
          </div>
        )}

        {/* ALREADY CONNECTED STATE */}
        {walletState.connected ? (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-3 text-left">
            <div className="space-y-1">
              <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Connected ({walletState.walletType})
              </span>
              <p className="text-xs font-mono text-white font-bold truncate">
                {walletState.address}
              </p>
            </div>
            <button
              onClick={() => {
                onDisconnect();
                onClose();
              }}
              className="w-full py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-rose-500/30"
            >
              <LogOut className="w-3.5 h-3.5" /> Disconnect Wallet
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {/* OPTION 1: WALLETCONNECT & ALL WALLETS (TRUST, METAMASK, OKX, ETC) */}
            <button
              onClick={handleOpenAppKit}
              disabled={connecting}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-sky-600 to-indigo-600 hover:brightness-110 text-white font-bold text-sm rounded-xl shadow-lg shadow-sky-600/20 transition-all flex items-center gap-3 cursor-pointer border border-sky-400/30 active:scale-[0.99] disabled:opacity-50"
            >
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4 text-sky-200 animate-pulse" />
              </div>
              <div className="text-left">
                <span className="block text-sm font-bold leading-tight">Connect Any Wallet</span>
                <span className="block text-[10px] text-sky-100 font-normal">Trust Wallet, MetaMask, OKX & 300+</span>
              </div>
            </button>

            {/* OPTION 2: INJECTED BROWSER EXTENSION */}
            {hasInjectedProvider && (
              <button
                onClick={() => handleDirectConnect('Injected')}
                disabled={connecting}
                className="w-full py-3.5 px-4 bg-[#1a2332] hover:bg-[#232d3f] border border-slate-700/60 rounded-xl transition-all flex items-center gap-3 text-white font-semibold text-sm cursor-pointer disabled:opacity-50 active:scale-[0.99]"
              >
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>Browser Extension Wallet</span>
              </button>
            )}

            {/* OPTION 3: EMAIL & PASSKEY */}
            <button
              onClick={handleEmailLogin}
              className="w-full py-3.5 px-4 bg-[#1a2332] hover:bg-[#232d3f] border border-slate-700/60 rounded-xl transition-all flex items-center gap-3 text-white font-semibold text-sm cursor-pointer active:scale-[0.99]"
            >
              <Mail className="w-5 h-5 text-amber-400 shrink-0" />
              <span>Log in with Email / Passkey</span>
            </button>

            {/* READ-ONLY COLLAPSIBLE */}
            <div className="pt-2 border-t border-slate-800/80">
              <details className="group text-left">
                <summary className="text-[10px] font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-300 flex items-center justify-between list-none">
                  <span>Enter Custom Address (Read-Only)</span>
                  <span className="text-[9px] text-slate-400 group-open:rotate-180 transition-transform">▼</span>
                </summary>
                <div className="pt-2 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="0x... EVM Address"
                      value={readOnlyAddr}
                      onChange={(e) => setReadOnlyAddr(e.target.value)}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono focus:outline-none focus:border-sky-500 text-white placeholder:text-slate-600"
                    />
                    <button
                      onClick={async () => {
                        if (readOnlyAddr.trim()) {
                          try {
                            setErrorMsg(null);
                            await onConnect('ReadOnly', false, readOnlyAddr.trim());
                            onClose();
                          } catch (err: any) {
                            setErrorMsg(err.message || 'Sync failed');
                          }
                        }
                      }}
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold rounded-xl uppercase tracking-wider cursor-pointer whitespace-nowrap transition-all"
                    >
                      Connect
                    </button>
                  </div>
                </div>
              </details>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};




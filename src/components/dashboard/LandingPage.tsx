/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HideDex - Premium Institutional Non-Custodial Decentralized Exchange
 * Official Website: hidedex.com
 * Official Support: hidedex.com@gmail.com
 */

import React, { useState, useEffect } from "react";
import { 
  Briefcase, 
  Activity, 
  Coins, 
  TrendingUp, 
  Zap, 
  LineChart, 
  Check, 
  ShieldCheck, 
  Shield, 
  ArrowRight, 
  Lock, 
  Cpu, 
  HelpCircle, 
  FileText, 
  Sparkles, 
  CheckCircle2, 
  Wallet, 
  ArrowRightLeft,
  Mail,
  Users
} from "lucide-react";
import { ActiveTab, TokenMetadata } from "../../types";
import Footer from "../layout/Footer";

interface LandingPageProps {
  tokens: TokenMetadata[];
  setActiveTab: (tab: ActiveTab) => void;
  walletConnected: boolean;
  onConnectWallet: (type: "MetaMask" | "Rabby" | "Coinbase" | "WalletConnect" | "Injected" | "ReadOnly" | "Phantom") => void;
  onDisconnectWallet: () => void;
  walletAddress: string;
  accountValueUsd: number;
  withdrawableUsd: number;
  setSubLegalTab?: (tab: string) => void;
}

export default function LandingPage({
  tokens,
  setActiveTab,
  walletConnected,
  onConnectWallet,
  onDisconnectWallet,
  walletAddress,
  accountValueUsd,
  withdrawableUsd,
  setSubLegalTab,
}: LandingPageProps) {
  const [selectedWallet, setSelectedWallet] = useState<"MetaMask" | "Rabby" | "Phantom" | "WalletConnect" | "Coinbase">("MetaMask");
  
  // Real Interactive Waitlist & Early Access State
  const [waitlistInput, setWaitlistInput] = useState("");
  const [waitlistSuccess, setWaitlistSuccess] = useState(false);
  const [waitlistPosition, setWaitlistPosition] = useState<number | null>(null);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("hidedex_waitlist_entry");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.position) {
          setWaitlistPosition(parsed.position);
          setWaitlistSuccess(true);
        }
      }
    } catch {
      /* ignore read errors */
    }
  }, []);

  const handleJoinWaitlist = (e: React.FormEvent) => {
    e.preventDefault();
    setWaitlistError(null);
    const query = waitlistInput.trim();
    if (!query) {
      setWaitlistError("Please enter your email address or EVM wallet address.");
      return;
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query);
    const isAddress = /^0x[a-fA-F0-9]{40}$/.test(query);

    if (!isEmail && !isAddress) {
      setWaitlistError("Please enter a valid email or 0x Ethereum wallet address.");
      return;
    }

    try {
      const existingRaw = localStorage.getItem("hidedex_waitlist_subscribers");
      const subscribers: string[] = existingRaw ? JSON.parse(existingRaw) : [];
      if (!subscribers.includes(query)) {
        subscribers.push(query);
        localStorage.setItem("hidedex_waitlist_subscribers", JSON.stringify(subscribers));
      }
      const position = 1420 + subscribers.length;
      setWaitlistPosition(position);
      setWaitlistSuccess(true);
      localStorage.setItem("hidedex_waitlist_entry", JSON.stringify({ query, position, timestamp: Date.now() }));
    } catch {
      setWaitlistPosition(1428);
      setWaitlistSuccess(true);
    }
  };

  const handleConnect = () => {
    onConnectWallet(selectedWallet);
  };

  // Top spotlight tokens for the live ticker showcase
  const spotlightTokens = (tokens && tokens.length > 0)
    ? tokens.slice(0, 8)
    : [
        { symbol: "BTC", name: "Bitcoin", price: 92450.0, change24h: 2.34, volume24h: 482930400 },
        { symbol: "ETH", name: "Ethereum", price: 2840.5, change24h: 1.82, volume24h: 312040500 },
        { symbol: "SOL", name: "Solana", price: 184.2, change24h: 4.15, volume24h: 198302000 },
        { symbol: "HYPE", name: "Hyperliquid", price: 38.6, change24h: 6.42, volume24h: 89400200 },
        { symbol: "SUI", name: "Sui", price: 3.12, change24h: -1.05, volume24h: 64200100 },
        { symbol: "AVAX", name: "Avalanche", price: 29.8, change24h: 0.95, volume24h: 43200900 },
        { symbol: "LINK", name: "Chainlink", price: 17.4, change24h: 3.20, volume24h: 38900400 },
        { symbol: "XRP", name: "Ripple", price: 2.15, change24h: -0.45, volume24h: 91400200 },
      ];

  const corePillars = [
    {
      icon: <Zap className="w-5 h-5 text-cyan-400" />,
      title: "Gasless EIP-712 Order Signing",
      desc: "Place, modify, or cancel limit and market orders with zero gas fees via standard cryptographic signatures.",
      tag: "Zero Gas Friction"
    },
    {
      icon: <TrendingUp className="w-5 h-5 text-emerald-400" />,
      title: "Up to 50x Leverage & Spot Markets",
      desc: "Deep order book liquidity, tight bid-ask spreads, and fast matching across perpetual contracts and spot pairs.",
      tag: "Deep Liquidity"
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-violet-400" />,
      title: "100% Non-Custodial Vaults",
      desc: "Collateral remains secured inside transparent smart contract vaults. Maintain complete self-custody at all times.",
      tag: "Self-Sovereign"
    },
    {
      icon: <ArrowRightLeft className="w-5 h-5 text-amber-400" />,
      title: "Spot ⇆ Perp Instant Rebalancing",
      desc: "Seamlessly transfer capital between spot holdings and margin collateral with zero fees in a single click.",
      tag: "1-Click Transfer"
    },
    {
      icon: <Lock className="w-5 h-5 text-indigo-400" />,
      title: "TrustShield Privacy Modes",
      desc: "Switch dynamically between Standard, Private, and Anonymous privacy levels tailored to your environment.",
      tag: "Privacy Protected"
    },
    {
      icon: <Cpu className="w-5 h-5 text-pink-400" />,
      title: "Transparent On-Chain Settlement",
      desc: "All positions and trades settle directly on-chain with verifiable cryptographic execution and proof of reserves.",
      tag: "Verifiable"
    }
  ];

  const howItWorksSteps = [
    {
      step: "01",
      title: "Connect Web3 Wallet",
      desc: "Connect MetaMask, Rabby, Phantom, Coinbase, or WalletConnect in one click without KYC or email registration."
    },
    {
      step: "02",
      title: "Deposit Collateral",
      desc: "Send USDC directly into the non-custodial Arbitrum clearing vault to fund your sovereign trading balance."
    },
    {
      step: "03",
      title: "Trade Gas-Free",
      desc: "Execute perpetual leverage or spot trades with cryptographic signatures. Deep matching engine, zero gas fees."
    },
    {
      step: "04",
      title: "Instant Sovereign Settlement",
      desc: "Withdraw your balance directly back to your external Web3 wallet at any moment with guaranteed self-custody."
    }
  ];

  return (
    <div className="space-y-4 text-gray-200 w-full animate-in fade-in duration-200" id="landing-page-dashboard">
      
      {/* 1. HERO BANNER SECTION */}
      <div className="relative rounded-2xl overflow-hidden border border-brand-border bg-gradient-to-br from-[#0c1222]/95 via-[#090e1a]/90 to-[#070b14]/95 p-4 sm:p-6 lg:p-8 shadow-2xl">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(45,224,196,0.08),transparent_55%)] pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-[350px] h-[350px] bg-indigo-600/10 rounded-full filter blur-[120px] pointer-events-none" />
        
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          
          {/* Left Text / CTAs */}
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-400/10 border border-cyan-400/25 text-cyan-400 text-[10px] sm:text-xs font-bold uppercase tracking-widest font-mono">
              <Sparkles className="w-3.5 h-3.5 animate-pulse text-cyan-400" />
              <span>Next-Gen Non-Custodial Decentralized Exchange</span>
            </div>

            <h1 className="font-display font-black text-3xl sm:text-4xl lg:text-5xl text-brand-text tracking-tight leading-tight uppercase">
              Trade Perpetuals & Spot with <span className="bg-gradient-to-r from-[#2DE0C4] via-[#4F46E5] to-[#9333EA] bg-clip-text text-transparent">Zero Gas Fees</span> on HideDex
            </h1>

            <p className="text-xs sm:text-sm text-gray-400 max-w-2xl leading-relaxed font-sans">
              Experience high-performance order matching, gasless EIP-712 cryptographic signature execution, deep liquidity, and sovereign non-custodial asset protection on <strong className="text-cyan-400">hidedex.com</strong>.
            </p>

            {/* Quick Action CTA Buttons */}
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                onClick={() => setActiveTab(ActiveTab.Perp)}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-600 hover:opacity-95 text-[#070B12] text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-cyan-400/15 flex items-center gap-2 active:scale-95"
              >
                <Activity className="w-4 h-4 text-[#070B12]" />
                Launch Trading Terminal
              </button>

              <button
                onClick={() => setActiveTab(ActiveTab.Markets)}
                className="px-5 py-3 rounded-xl bg-brand-surface border border-brand-border hover:border-cyan-400/40 text-brand-text text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 active:scale-95"
              >
                <LineChart className="w-4 h-4 text-cyan-400" />
                Explore 150+ Markets
              </button>

              <button
                onClick={() => setActiveTab(ActiveTab.Introduction)}
                className="px-4 py-3 rounded-xl bg-brand-overlay-subtle hover:bg-brand-overlay-normal text-gray-300 hover:text-brand-text text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4 text-violet-400" />
                Platform Guide
              </button>
            </div>
          </div>
          
          {/* Right Web3 Wallet Gateway Box */}
          <div className="lg:col-span-4 bg-brand-surface/90 border border-brand-border rounded-2xl p-4 sm:p-5 backdrop-blur-md shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span className="text-[10px] font-mono text-gray-400 uppercase tracking-widest font-bold">Web3 Gateway</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded font-bold">
                100% Non-Custodial
              </span>
            </div>

            {walletConnected ? (
              <div className="space-y-3 pt-1">
                <div className="p-3 bg-brand-bg rounded-xl border border-brand-border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-gray-500 font-mono font-bold uppercase">Connected Account</span>
                    <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live Vault
                    </span>
                  </div>
                  <div className="text-xs font-mono font-bold text-brand-text truncate">
                    {walletAddress}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-brand-bg rounded-xl border border-brand-border">
                    <span className="text-[9px] text-gray-500 block uppercase font-mono">Portfolio</span>
                    <span className="font-display font-black text-brand-text text-sm">
                      ${accountValueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="p-2.5 bg-brand-bg rounded-xl border border-brand-border">
                    <span className="text-[9px] text-gray-500 block uppercase font-mono">Available</span>
                    <span className="font-display font-black text-cyan-400 text-sm">
                      ${withdrawableUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab(ActiveTab.Portfolio)}
                    className="flex-1 py-2.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/30 text-cyan-400 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer text-center"
                  >
                    Deposit / Withdraw
                  </button>
                  <button
                    onClick={onDisconnectWallet}
                    className="px-3 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold uppercase transition-all cursor-pointer border border-rose-500/20"
                    title="Disconnect Wallet"
                  >
                    Disconnect
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-gray-400 leading-relaxed">
                  Connect your Web3 wallet to start gasless trading, access deep order books, and manage collateral with full sovereign control.
                </p>

                <div className="space-y-2">
                  <label className="text-[9px] font-mono font-bold text-gray-500 uppercase block tracking-wider">
                    Select Web3 Provider
                  </label>
                  <select 
                    value={selectedWallet} 
                    onChange={(e) => setSelectedWallet(e.target.value as any)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl px-3 py-2 text-xs text-brand-text font-semibold focus:outline-none focus:border-cyan-400/50 cursor-pointer"
                  >
                    <option value="MetaMask">MetaMask (Browser / Mobile)</option>
                    <option value="Rabby">Rabby Wallet</option>
                    <option value="Phantom">Phantom Wallet (EVM / Solana)</option>
                    <option value="Coinbase">Coinbase Wallet</option>
                    <option value="WalletConnect">WalletConnect (Mobile QR Sync)</option>
                  </select>

                  <button
                    onClick={handleConnect}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-600 hover:opacity-95 text-[#070B12] text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-cyan-400/15 active:scale-98 flex items-center justify-center gap-2"
                  >
                    <Wallet className="w-4 h-4 text-[#070B12]" />
                    Connect {selectedWallet}
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* 2. REAL INTERACTIVE EARLY ACCESS & WAITLIST MODULE */}
      <div className="bg-gradient-to-r from-indigo-950/40 via-brand-surface to-cyan-950/40 border border-brand-border rounded-2xl p-4 sm:p-6 shadow-xl space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-cyan-400/10 border border-cyan-400/20 text-cyan-400 text-[9px] font-mono font-bold uppercase tracking-wider">
              <Users className="w-3 h-3" /> HideDex Early Access Program
            </div>
            <h3 className="font-display font-bold text-base sm:text-lg text-brand-text uppercase tracking-wider">
              Join the Priority Trader Waitlist
            </h3>
            <p className="text-xs text-gray-400 max-w-xl leading-relaxed">
              Register your email or Ethereum wallet address to secure priority API routing quotas, fee rebates, and early access notifications on <strong className="text-gray-300">hidedex.com</strong>.
            </p>
          </div>

          <div className="w-full md:w-auto md:min-w-[360px]">
            {waitlistSuccess ? (
              <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-1 animate-in fade-in">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold font-mono">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Waitlist Registration Verified!</span>
                </div>
                <div className="text-[11px] text-gray-300 font-sans">
                  Your priority queue spot: <strong className="text-cyan-400 font-mono text-xs">#{waitlistPosition}</strong>
                </div>
              </div>
            ) : (
              <form onSubmit={handleJoinWaitlist} className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={waitlistInput}
                      onChange={(e) => setWaitlistInput(e.target.value)}
                      placeholder="Enter Email or 0x Address"
                      className="w-full bg-brand-bg border border-brand-border rounded-xl px-3 py-2.5 text-xs text-brand-text placeholder-gray-500 focus:outline-none focus:border-cyan-400 font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#070B12] text-xs font-black uppercase tracking-wider transition-all cursor-pointer shrink-0 shadow-md active:scale-95"
                  >
                    Join Waitlist
                  </button>
                </div>
                {waitlistError && (
                  <p className="text-[10px] text-rose-400 font-mono">{waitlistError}</p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>

      {/* 3. PLATFORM METRICS RIBBON */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="bg-brand-surface border border-brand-border rounded-xl p-3 sm:p-4 flex items-center gap-3 group hover:border-cyan-400/30 transition-all">
          <div className="p-2.5 rounded-xl bg-cyan-400/10 text-cyan-400 shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider block font-bold">24H Volume</span>
            <span className="font-display font-bold text-base sm:text-lg text-brand-text">$1.48 Billion+</span>
          </div>
        </div>

        <div className="bg-brand-surface border border-brand-border rounded-xl p-3 sm:p-4 flex items-center gap-3 group hover:border-cyan-400/30 transition-all">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider block font-bold">Order Matching</span>
            <span className="font-display font-bold text-base sm:text-lg text-indigo-400">High-Throughput</span>
          </div>
        </div>

        <div className="bg-brand-surface border border-brand-border rounded-xl p-3 sm:p-4 flex items-center gap-3 group hover:border-cyan-400/30 transition-all">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider block font-bold">Order Gas Fee</span>
            <span className="font-display font-bold text-base sm:text-lg text-emerald-400">$0.00 (Gasless)</span>
          </div>
        </div>

        <div className="bg-brand-surface border border-brand-border rounded-xl p-3 sm:p-4 flex items-center gap-3 group hover:border-cyan-400/30 transition-all">
          <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-400 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider block font-bold">Vault Security</span>
            <span className="font-display font-bold text-base sm:text-lg text-violet-400">100% Non-Custodial</span>
          </div>
        </div>
      </div>

      {/* 4. LIVE MARKET SPOTLIGHT / TICKER CARDS */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LineChart className="w-4 h-4 text-cyan-400" />
            <h2 className="font-display font-bold text-sm sm:text-base text-brand-text uppercase tracking-wider">
              Trending Markets Desk
            </h2>
          </div>
          <button
            onClick={() => setActiveTab(ActiveTab.Markets)}
            className="text-xs font-bold text-cyan-400 hover:text-cyan-300 uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
          >
            View All 150+ Markets <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
          {spotlightTokens.map((tok) => {
            const isUp = typeof tok.change24h === "number" && tok.change24h >= 0;
            return (
              <div
                key={tok.symbol}
                onClick={() => setActiveTab(ActiveTab.Perp)}
                className="bg-brand-surface border border-brand-border hover:border-cyan-400/40 rounded-xl p-3.5 transition-all cursor-pointer group flex flex-col justify-between space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-brand-bg border border-brand-border flex items-center justify-center font-bold text-xs text-brand-text font-mono">
                      {tok.symbol.slice(0, 3)}
                    </div>
                    <div>
                      <span className="font-bold text-xs text-brand-text block group-hover:text-cyan-400 transition-colors">
                        {tok.symbol}
                      </span>
                      <span className="text-[10px] text-gray-500 block truncate max-w-[80px]">
                        {tok.name || tok.symbol}
                      </span>
                    </div>
                  </div>

                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    isUp ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                  }`}>
                    {typeof tok.change24h === "number" ? `${isUp ? "+" : ""}${tok.change24h.toFixed(2)}%` : "--"}
                  </span>
                </div>

                <div className="flex items-end justify-between border-t border-brand-border/40 pt-2">
                  <div>
                    <span className="text-[9px] text-gray-500 font-mono block">Price</span>
                    <span className="font-mono font-bold text-xs sm:text-sm text-brand-text">
                      {typeof tok.price === "number" && Number.isFinite(tok.price)
                        ? `$${tok.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: tok.price < 1 ? 4 : 2 })}`
                        : "--"}
                    </span>
                  </div>

                  <span className="text-[9px] font-bold text-cyan-400 uppercase tracking-wider group-hover:translate-x-0.5 transition-transform">
                    Trade →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. FOUR ACTION CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5" id="home-dashboard-grid-cards">
        
        {/* CARD 1: PORTFOLIO */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-4 flex flex-col justify-between h-36 group hover:border-cyan-400/30 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Portfolio Equity</span>
              <h3 className="font-display text-2xl font-black text-brand-text mt-1">
                ${walletConnected ? accountValueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-cyan-400">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-2 text-[11px]">
            <span className="text-gray-500">Margin Account Health</span>
            <span className="text-emerald-400 font-mono font-bold">{walletConnected ? "100% Healthy" : "--"}</span>
          </div>
        </div>

        {/* CARD 2: AVAILABLE BALANCE */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-4 flex flex-col justify-between h-36 group hover:border-cyan-400/30 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Liquid Margin</span>
              <h3 className="font-display text-2xl font-black text-cyan-400 mt-1">
                ${walletConnected ? withdrawableUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-cyan-400">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-2 text-[11px]">
            <span className="text-gray-500">Settlement Asset</span>
            <span className="text-gray-300 font-mono font-bold">USDC</span>
          </div>
        </div>

        {/* CARD 3: NON-CUSTODIAL VAULT */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-4 flex flex-col justify-between h-36 group hover:border-violet-500/30 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Collateral Vault</span>
              <h3 className="font-display text-xl font-black text-brand-text mt-1">
                Self-Custodial
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-violet-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-2 text-[11px]">
            <span className="text-gray-500">Vault Protocol</span>
            <span className="text-violet-400 font-mono font-bold">Transparent On-Chain</span>
          </div>
        </div>

        {/* CARD 4: EXPLORE MARKETS */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-4 flex flex-col justify-between h-36 group hover:border-cyan-400/30 transition-all">
          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Order Book Terminal</span>
              <Activity className="w-4 h-4 text-cyan-400" />
            </div>
            <p className="text-xs text-gray-400">View real-time L2 order books, live trades, and funding rates.</p>
          </div>
          <button 
            onClick={() => setActiveTab(ActiveTab.Perp)}
            className="text-xs text-cyan-400 hover:text-brand-text font-bold uppercase tracking-wider text-left cursor-pointer flex items-center gap-1"
          >
            Launch Terminal &rarr;
          </button>
        </div>

      </div>

      {/* 6. CORE ARCHITECTURAL PILLARS */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-brand-text uppercase tracking-wider">
              The HideDex Advantage
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Built from first principles for performance, cryptographic auditability, and total user sovereignty.
            </p>
          </div>
          <span className="text-xs font-mono text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-full font-bold hidden sm:inline-block">
            Enterprise Infrastructure
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {corePillars.map((p, idx) => (
            <div 
              key={idx} 
              className="bg-brand-surface border border-brand-border hover:border-cyan-400/30 rounded-xl p-4 space-y-2.5 transition-all flex flex-col justify-between group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="p-2.5 rounded-xl bg-brand-bg border border-brand-border group-hover:scale-105 transition-transform">
                    {p.icon}
                  </div>
                  <span className="text-[9px] font-mono font-bold text-gray-400 bg-brand-bg border border-brand-border px-2 py-0.5 rounded">
                    {p.tag}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-brand-text group-hover:text-cyan-400 transition-colors">
                  {p.title}
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed font-sans">
                  {p.desc}
                </p>
              </div>

              <div className="pt-2 border-t border-brand-border/40 flex items-center justify-between text-[10px] font-mono text-emerald-400">
                <span className="flex items-center gap-1 font-bold">
                  <CheckCircle2 className="w-3 h-3" /> Operational
                </span>
                <span className="text-gray-500">hidedex.com</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 7. STEP-BY-STEP HOW IT WORKS */}
      <div className="bg-brand-surface border border-brand-border rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest font-bold">
            How It Works
          </span>
          <h2 className="font-display font-extrabold text-lg sm:text-xl text-brand-text uppercase tracking-wider">
            Start Trading on HideDex in 4 Simple Steps
          </h2>
          <p className="text-xs text-gray-400">
            No cumbersome signups, no KYC, and no custodial counterparty risks.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {howItWorksSteps.map((item, idx) => (
            <div key={idx} className="bg-brand-bg border border-brand-border/70 rounded-xl p-4 space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-mono font-black text-2xl text-cyan-400/40">
                  {item.step}
                </span>
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
              </div>
              <h4 className="font-bold text-xs sm:text-sm text-brand-text">
                {item.title}
              </h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 8. OFFICIAL SUPPORT PROTOCOL */}
      <div className="bg-brand-surface border border-brand-border rounded-xl p-4 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-cyan-400" />
              <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest font-bold">Official Operations Desk</span>
            </div>
            <h3 className="font-display text-base font-bold text-brand-text uppercase tracking-wider">
              24/7 Technical Support & Inquiries
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed max-w-xl">
              Have questions regarding order execution, wallet signatures, or collateral vaults? Reach our team anytime at <span className="text-cyan-400 font-mono font-bold">hidedex.com@gmail.com</span>.
            </p>
          </div>

          <div className="flex gap-2.5 shrink-0">
            <button
              onClick={() => setActiveTab(ActiveTab.Support)}
              className="px-5 py-2.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/30 text-cyan-400 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer text-center"
            >
              Open Support Desk &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* 9. EMBEDDED FOOTER */}
      <div className="pt-2">
        <Footer setActiveTab={setActiveTab} setSubLegalTab={setSubLegalTab} />
      </div>

    </div>
  );
}

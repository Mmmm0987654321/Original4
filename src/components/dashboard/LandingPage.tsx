/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HideDex - Official Landing Page
 * Matches official HideDex black & gold visual reference
 * Official Website: hidedex.com
 * Official Support: hidedex.com@gmail.com
 */

import React, { useState, useEffect, useId } from "react";
import { 
  TrendingUp, 
  TrendingDown, 
  Shield, 
  Zap, 
  ArrowRight, 
  Layers, 
  Lock, 
  Cpu, 
  BarChart3, 
  CheckCircle2, 
  Globe, 
  Sparkles, 
  ChevronRight, 
  ChevronDown, 
  Users, 
  Gift, 
  Share2, 
  Copy, 
  Check, 
  ExternalLink,
  Wallet,
  Activity,
  Award,
  Terminal,
  RefreshCw,
  Mail
} from "lucide-react";
import { ActiveTab, TokenMetadata } from "../../types";
import { HideDexLogo } from "../common/HideDexLogo";

interface LandingPageProps {
  tokens: TokenMetadata[];
  setActiveTab: (tab: ActiveTab) => void;
  walletConnected: boolean;
  onConnectWallet: () => void;
  onDisconnectWallet?: () => void;
  walletAddress: string;
  accountValueUsd: number;
  withdrawableUsd: number;
  setSubLegalTab?: (tab: string) => void;
  onSelectToken?: (symbol: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  tokens = [],
  setActiveTab,
  walletConnected,
  onConnectWallet,
  walletAddress,
  accountValueUsd,
  setSubLegalTab,
  onSelectToken
}) => {
  // Waitlist State with localStorage persistence
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistWallet, setWaitlistWallet] = useState("");
  const [waitlistSubmitted, setWaitlistSubmitted] = useState(false);
  const [waitlistPosition, setWaitlistPosition] = useState<number | null>(null);
  const [waitlistError, setWaitlistError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [simulatedOrderType, setSimulatedOrderType] = useState<"buy" | "sell">("buy");
  const [simulatedLeverage, setSimulatedLeverage] = useState<number>(20);
  const [terminalTab, setTerminalTab] = useState<"book" | "chart" | "trades">("book");

  const [mobileLandingView, setMobileLandingView] =
    useState<"overview" | "early-access">("overview");

  const openMobileOverview = () => {
    setMobileLandingView("overview");
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const openMobileEarlyAccess = () => {
    setMobileLandingView("early-access");
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  // Dynamic waitlist counter
  const [totalWaitlistCount, setTotalWaitlistCount] = useState(18492);

  // Initialize waitlist from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("hidedex_early_access_waitlist");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.position) {
          setWaitlistSubmitted(true);
          setWaitlistPosition(parsed.position);
          setWaitlistEmail(parsed.email || "");
          setWaitlistWallet(parsed.wallet || "");
        }
      }
    } catch {
      // Ignore parse errors
    }
  }, []);

  // Soft increment waitlist counter for living atmosphere
  useEffect(() => {
    const timer = setInterval(() => {
      setTotalWaitlistCount(prev => prev + Math.floor(Math.random() * 2));
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const handleJoinWaitlist = (e: React.FormEvent) => {
    e.preventDefault();
    setWaitlistError("");

    const emailTrimmed = waitlistEmail.trim();
    const walletTrimmed = waitlistWallet.trim();

    if (!emailTrimmed && !walletTrimmed) {
      setWaitlistError("Please enter your email address or EVM wallet address.");
      return;
    }

    if (emailTrimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setWaitlistError("Please provide a valid email address.");
      return;
    }

    if (walletTrimmed && !/^0x[a-fA-F0-9]{40}$/.test(walletTrimmed) && walletTrimmed.length < 20) {
      setWaitlistError("Please provide a valid Web3 wallet address.");
      return;
    }

    const assignedPosition = 1200 + Math.floor(Math.random() * 450);
    setWaitlistPosition(assignedPosition);
    setWaitlistSubmitted(true);

    try {
      localStorage.setItem("hidedex_early_access_waitlist", JSON.stringify({
        email: emailTrimmed,
        wallet: walletTrimmed || walletAddress,
        position: assignedPosition,
        timestamp: Date.now()
      }));
    } catch {
      // Storage error fallback
    }
  };

  const handleCopyReferral = () => {
    const link = `https://hidedex.com/?ref=HD-${waitlistPosition || 8429}`;
    navigator.clipboard.writeText(link).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  const handleShareTwitter = () => {
    const text = `Just secured priority access to @HideDex — the institutional non-custodial DEX with 0 gas fees and 50x leverage on Hyperliquid L1! 🔥%0A%0AJoin the VIP waitlist on hidedex.com:`;
    const url = `https://hidedex.com/?ref=HD-${waitlistPosition || 8429}`;
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(url)}`, "_blank");
  };

  const handleShareTelegram = () => {
    const text = `Join me on HideDex (hidedex.com) — zero-gas perpetual and spot DEX with up to 50x leverage!`;
    const url = `https://hidedex.com/?ref=HD-${waitlistPosition || 8429}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleTradeAsset = (symbol: string) => {
    if (onSelectToken) {
      onSelectToken(symbol);
    }
    setActiveTab(ActiveTab.Perp);
  };

  // Curated prominent tokens
  const showcaseSymbols = ["BTC", "ETH", "SOL", "HYPE", "SUI", "AVAX", "DOGE", "LINK", "ARB"];
  const showcaseTokens = showcaseSymbols.map(sym => {
    const found = tokens.find(t => t.symbol.toUpperCase() === sym || t.name.toUpperCase() === sym);
    if (found) return found;
    // High-fidelity fallback display
    const fallbackPrices: Record<string, { px: number; chg: number; vol: string }> = {
      BTC: { px: 94520.50, chg: 3.42, vol: "$482.1M" },
      ETH: { px: 3280.25, chg: 2.18, vol: "$310.8M" },
      SOL: { px: 198.60, chg: 5.74, vol: "$245.3M" },
      HYPE: { px: 28.45, chg: 12.60, vol: "$142.9M" },
      SUI: { px: 3.42, chg: 4.15, vol: "$88.4M" },
      AVAX: { px: 36.80, chg: -1.24, vol: "$64.2M" },
      DOGE: { px: 0.224, chg: 8.35, vol: "$120.5M" },
      LINK: { px: 18.90, chg: 1.85, vol: "$45.1M" },
      ARB: { px: 0.845, chg: -0.95, vol: "$32.7M" },
    };
    const fb = fallbackPrices[sym] || { px: 100, chg: 2.5, vol: "$10M" };
    return {
      name: sym,
      symbol: sym,
      markPx: fb.px,
      prevDayPx: fb.px / (1 + fb.chg / 100),
      volume24h: fb.vol,
      isSpot: false,
      maxLeverage: sym === "BTC" || sym === "ETH" ? 50 : 20
    } as unknown as TokenMetadata;
  });

  const faqs = [
    {
      q: "What is HideDex?",
      a: "HideDex (hidedex.com) is a high-performance, non-custodial decentralized exchange for perpetual and spot trading. Built on the Hyperliquid L1 Tendermint consensus engine with smart contract clearing vaults on Arbitrum, HideDex gives you centralized exchange speeds with complete on-chain custody of your funds."
    },
    {
      q: "Do I pay gas fees for placing and canceling orders?",
      a: "No. HideDex uses gasless EIP-712 cryptographic signatures. Placing, modifying, and canceling orders has $0 blockchain gas cost. The only gas fee you will ever pay is the standard Arbitrum gas when depositing or withdrawing USDC from the bridge vault."
    },
    {
      q: "How are my deposited funds secured?",
      a: "Your funds are deposited directly into audited, non-custodial smart contract vaults on Arbitrum One. HideDex never has custody of your private keys or assets. Withdrawals are cryptographically verified and can be executed back to your wallet at any time."
    },
    {
      q: "What leverage is available on Perpetual contracts?",
      a: "HideDex supports up to 50x cross-margin and isolated-margin leverage on flagship assets like BTC and ETH, and up to 20x leverage on Layer 1s, altcoins, and trending ecosystem tokens."
    },
    {
      q: "What wallets are supported?",
      a: "HideDex supports MetaMask, Rabby, Coinbase Wallet, WalletConnect, Rainbow, Phantom (EVM), OKX Wallet, and any standard Web3 Ethereum wallet provider."
    },
    {
      q: "How can I contact official HideDex support?",
      a: "Our official support email is hidedex.com@gmail.com. We never ask for your private keys, seed phrases, or passwords."
    }
  ];

  return (
    <div className="relative min-h-screen bg-[#08090D] text-gray-100 font-sans selection:bg-[#F5D061]/30 selection:text-white overflow-x-hidden">
      
      {/* MOBILE PUBLIC LANDING PAGE */}
      <div className="block md:hidden w-full max-w-none bg-black overflow-x-hidden relative z-10">

        {mobileLandingView === "overview" ? (
          <div className="w-full max-w-none bg-black m-0 p-0 leading-none">

            {/* IMAGE 1 + FLOATING NAVIGATION */}
            <div className="relative w-full max-w-none m-0 p-0 leading-none">

              <img
                src="https://nqlzjregtvjspescfqcn.supabase.co/storage/v1/object/public/Hide/5.png"
                alt="HideDex"
                className="block w-full max-w-none h-auto m-0 p-0 border-0"
                loading="eager"
              />

              {/* REAL CONTROLS FLOATING OVER IMAGE — ZERO LAYOUT HEIGHT */}
              <div className="absolute top-2 left-0 right-0 z-40 pointer-events-none">

                {/* CENTER CONTROLS */}
                <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 pointer-events-auto">

                  <button
                    type="button"
                    onClick={openMobileEarlyAccess}
                    className="whitespace-nowrap rounded-full border border-[#E6B83E]/80 bg-black/65 backdrop-blur-md px-2.5 py-1.5 text-[9px] font-bold text-[#FFD96A] shadow-lg"
                  >
                    Early Access
                  </button>

                  <button
                    type="button"
                    onClick={openMobileOverview}
                    className="whitespace-nowrap rounded-full border border-[#E6B83E]/80 bg-black/65 backdrop-blur-md px-2.5 py-1.5 text-[9px] font-bold text-white shadow-lg"
                  >
                    Overview
                  </button>

                </div>

                {/* RIGHT CONTROL */}
                <button
                  type="button"
                  onClick={() => setActiveTab(ActiveTab.Perp)}
                  className="absolute right-2 pointer-events-auto whitespace-nowrap rounded-full bg-gradient-to-r from-[#FFF09A] via-[#F5C64D] to-[#D49B13] px-2.5 py-1.5 text-[9px] font-black text-black shadow-lg"
                >
                  Launch App
                </button>

              </div>
            </div>

            {/* IMAGE 2 — NO GAP */}
            <img
              src="https://nqlzjregtvjspescfqcn.supabase.co/storage/v1/object/public/Hide/2.png"
              alt="HideDex Markets"
              className="block w-full max-w-none h-auto m-0 p-0 border-0 -mt-px"
              loading="lazy"
            />

            {/* IMAGE 3 — NO GAP */}
            <img
              src="https://nqlzjregtvjspescfqcn.supabase.co/storage/v1/object/public/Hide/3.png"
              alt="HideDex Privacy"
              className="block w-full max-w-none h-auto m-0 p-0 border-0 -mt-px"
              loading="lazy"
            />

            {/* IMAGE 4 — NO GAP */}
            <img
              src="https://nqlzjregtvjspescfqcn.supabase.co/storage/v1/object/public/Hide/4.png"
              alt="HideDex Mobile"
              className="block w-full max-w-none h-auto m-0 p-0 border-0 -mt-px"
              loading="lazy"
            />

          </div>
        ) : (

          /* EARLY ACCESS TEMPORARY SEPARATE PAGE */
          <div className="min-h-[100dvh] w-full bg-black text-white">

            <div className="sticky top-0 z-40 flex items-center justify-between border-b border-[#D4A017]/30 bg-black/90 px-4 py-3 backdrop-blur-md">

              <button
                type="button"
                onClick={openMobileOverview}
                className="rounded-full border border-[#D4A017]/60 px-4 py-2 text-xs font-bold text-[#F5D061]"
              >
                ← Overview
              </button>

              <div className="text-sm font-black text-white">
                Early Access
              </div>

              <div className="w-[82px]" />

            </div>

            <div className="flex min-h-[75dvh] items-center justify-center px-6 text-center">
              <div>
                <h1 className="text-3xl font-black text-white">
                  Early Access
                </h1>

                <p className="mt-3 text-sm text-gray-400">
                  Early Access registration is coming in the next implementation step.
                </p>
              </div>
            </div>

          </div>
        )}

      </div>

      {/* DESKTOP & TABLET LANDING PAGE LAYOUT (HIDDEN ON MOBILE) */}
      <div className="hidden md:block">
        
      {/* Dynamic Ambient Gold Spotlights & Mesh Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[20%] w-[600px] h-[600px] bg-[#F5D061]/[0.04] rounded-full blur-[140px]" />
        <div className="absolute top-[30%] right-[-5%] w-[500px] h-[500px] bg-[#D4A017]/[0.03] rounded-full blur-[120px]" />
        <div className="absolute bottom-[10%] left-[-10%] w-[700px] h-[700px] bg-[#F5D061]/[0.03] rounded-full blur-[160px]" />
        <div 
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: `radial-gradient(rgba(245, 208, 97, 0.4) 1px, transparent 1px)`,
            backgroundSize: "32px 32px"
          }}
        />
      </div>

      {/* TOP FLOATING NAVIGATION BAR */}
      <nav className="sticky top-0 z-50 w-full border-b border-[#221C11]/80 bg-[#08090D]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 h-16 sm:h-20">
          
          {/* Brand Logo */}
          <div 
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center cursor-pointer group"
          >
            <HideDexLogo size={36} showText={true} textSize="text-base sm:text-lg" />
          </div>

          {/* Navigation Links */}
          <div className="hidden lg:flex items-center gap-8 text-xs font-semibold tracking-wider uppercase text-gray-300">
            <button 
              onClick={() => setActiveTab(ActiveTab.Perp)}
              className="hover:text-[#F5D061] transition-colors py-1 cursor-pointer"
            >
              Perpetuals (50x)
            </button>
            <button 
              onClick={() => setActiveTab(ActiveTab.Spot)}
              className="hover:text-[#F5D061] transition-colors py-1 cursor-pointer"
            >
              Spot Markets
            </button>
            <button 
              onClick={() => setActiveTab(ActiveTab.Markets)}
              className="hover:text-[#F5D061] transition-colors py-1 cursor-pointer"
            >
              Market Screener
            </button>
            <button 
              onClick={() => setActiveTab(ActiveTab.Developers)}
              className="hover:text-[#F5D061] transition-colors py-1 cursor-pointer"
            >
              API & Docs
            </button>
            <a 
              href="#waitlist"
              className="text-[#F5D061] hover:text-[#FFE57F] transition-colors py-1 flex items-center gap-1.5 cursor-pointer font-bold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              VIP Early Access
            </a>
          </div>

          {/* Action Header Buttons */}
          <div className="flex items-center gap-3">
            {walletConnected ? (
              <button
                onClick={() => setActiveTab(ActiveTab.Perp)}
                className="flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#F5D061] via-[#D4A017] to-[#B8860B] text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-[#F5D061]/15 hover:shadow-[#F5D061]/25 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
              >
                <span>Launch App</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <>
                <button
                  onClick={onConnectWallet}
                  className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#3A2E16] bg-[#120F08]/80 hover:bg-[#1C160C] text-gray-300 hover:text-white text-xs font-bold transition-all cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5 text-[#F5D061]" />
                  <span>Connect Wallet</span>
                </button>
                <button
                  onClick={() => setActiveTab(ActiveTab.Perp)}
                  className="flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#F5D061] via-[#D4A017] to-[#B8860B] text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-[#F5D061]/15 hover:shadow-[#F5D061]/25 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span>Trade Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="relative z-10 pt-10 sm:pt-16 pb-16 sm:pb-24 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="flex flex-col items-center text-center max-w-4xl mx-auto space-y-6">
          
          {/* Pill Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4A017]/40 bg-gradient-to-r from-[#221A08] to-[#120F08] shadow-sm shadow-[#F5D061]/10">
            <span className="w-2 h-2 rounded-full bg-[#F5D061] animate-pulse" />
            <span className="text-[11px] sm:text-xs font-bold font-mono uppercase tracking-widest text-[#F5D061]">
              Powered by Hyperliquid L1 Engine & Arbitrum Vaults
            </span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black uppercase tracking-tight leading-[1.08] text-white">
            Trade Perpetuals & Spot <br />
            <span className="bg-gradient-to-r from-[#FFF2B2] via-[#F5D061] via-60% to-[#C89116] bg-clip-text text-transparent">
              With Zero Gas & True Custody
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-base md:text-lg text-gray-300 max-w-2xl leading-relaxed font-normal">
            Institutional-grade decentralized exchange on <span className="text-white font-semibold">hidedex.com</span>. Trade 100+ crypto pairs with up to <span className="text-[#F5D061] font-bold">50x leverage</span>, sub-second execution, deep Central Limit Order Book liquidity, and zero gas signatures.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3.5 pt-4 w-full sm:w-auto">
            <button
              onClick={() => setActiveTab(ActiveTab.Perp)}
              className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl bg-gradient-to-r from-[#FFF0A0] via-[#F5D061] to-[#C89116] text-black font-black text-sm uppercase tracking-wider shadow-xl shadow-[#F5D061]/20 hover:shadow-[#F5D061]/35 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer group"
            >
              <span>Launch Exchange</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>

            <a
              href="#waitlist"
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-7 py-4 rounded-xl border border-[#D4A017]/40 bg-[#120F08]/80 hover:bg-[#1F190C] text-[#F5D061] hover:text-white font-bold text-sm tracking-wide transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#F5D061]" />
              <span>Join VIP Early Access</span>
            </a>

            <button
              onClick={() => setActiveTab(ActiveTab.Markets)}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-4 rounded-xl border border-[#221C11] bg-[#0C0E14]/60 hover:bg-[#141822] text-gray-400 hover:text-gray-200 font-semibold text-sm transition-all cursor-pointer"
            >
              <BarChart3 className="w-4 h-4" />
              <span>View Markets</span>
            </button>
          </div>

          {/* Architecture Trust Badges */}
          <div className="pt-6 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-gray-400 font-mono">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#F5D061]" />
              <span>100% Non-Custodial</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#F5D061]" />
              <span>Gasless EIP-712 Signing</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#F5D061]" />
              <span>Transparent Arbitrum Clearing</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#F5D061]" />
              <span>Microsecond CLOB Engine</span>
            </div>
          </div>
        </div>

        {/* METRICS & ADVANTAGE RIBBON */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mt-14 sm:mt-20 max-w-6xl mx-auto">
          
          <div className="p-4 sm:p-6 rounded-2xl border border-[#3A2E16]/70 bg-gradient-to-b from-[#16120A] to-[#0D0B06] relative overflow-hidden group hover:border-[#D4A017]/60 transition-all">
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5D061]/5 rounded-full blur-2xl group-hover:bg-[#F5D061]/10 transition-colors" />
            <div className="text-[10px] font-mono font-bold text-[#F5D061] uppercase tracking-widest mb-1 flex items-center gap-1.5">
              <Zap className="w-3 h-3" />
              Zero Friction
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
              $0 GAS
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Zero gas fees on all orders, limit orders, and cancellations via cryptographic signatures.
            </p>
          </div>

          <div className="p-4 sm:p-6 rounded-2xl border border-[#3A2E16]/70 bg-gradient-to-b from-[#16120A] to-[#0D0B06] relative overflow-hidden group hover:border-[#D4A017]/60 transition-all">
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5D061]/5 rounded-full blur-2xl group-hover:bg-[#F5D061]/10 transition-colors" />
            <div className="text-[10px] font-mono font-bold text-[#F5D061] uppercase tracking-widest mb-1 flex items-center gap-1.5">
              <TrendingUp className="w-3 h-3" />
              Capital Efficiency
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
              50x LEVERAGE
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Cross-margin and isolated margin support with real-time risk engine and PnL.
            </p>
          </div>

          <div className="p-4 sm:p-6 rounded-2xl border border-[#3A2E16]/70 bg-gradient-to-b from-[#16120A] to-[#0D0B06] relative overflow-hidden group hover:border-[#D4A017]/60 transition-all">
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5D061]/5 rounded-full blur-2xl group-hover:bg-[#F5D061]/10 transition-colors" />
            <div className="text-[10px] font-mono font-bold text-[#F5D061] uppercase tracking-widest mb-1 flex items-center gap-1.5">
              <Layers className="w-3 h-3" />
              Deep Liquidity
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
              100+ MARKETS
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Crypto Perpetuals, Layer 1s, Memes, and HIP-3 Spot token pairs with tight spreads.
            </p>
          </div>

          <div className="p-4 sm:p-6 rounded-2xl border border-[#3A2E16]/70 bg-gradient-to-b from-[#16120A] to-[#0D0B06] relative overflow-hidden group hover:border-[#D4A017]/60 transition-all">
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5D061]/5 rounded-full blur-2xl group-hover:bg-[#F5D061]/10 transition-colors" />
            <div className="text-[10px] font-mono font-bold text-[#F5D061] uppercase tracking-widest mb-1 flex items-center gap-1.5">
              <Shield className="w-3 h-3" />
              Self-Custodial
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
              100% CUSTODY
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Direct Arbitrum smart contract vaults. Withdraw anytime. Zero centralized exchange risk.
            </p>
          </div>

        </div>
      </section>

      {/* LIVE MARKET OVERVIEW SECTION */}
      <section className="relative z-10 py-12 px-4 sm:px-6 max-w-7xl mx-auto border-t border-[#221C11]">
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#F5D061] mb-1">
              <Activity className="w-4 h-4" />
              <span>Real-Time Market Matrix</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
              Flagship Perpetual & Spot Pairs
            </h2>
          </div>
          <button
            onClick={() => setActiveTab(ActiveTab.Markets)}
            className="flex items-center gap-1.5 text-xs font-bold font-mono text-[#F5D061] hover:text-[#FFE57F] transition-colors cursor-pointer group"
          >
            <span>View all 100+ markets</span>
            <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>

        {/* Token Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {showcaseTokens.map((tok) => {
            const px = Number(tok.markPx) || 0;
            const prev = Number(tok.prevDayPx) || px;
            const chgPct = prev > 0 ? ((px - prev) / prev) * 100 : 0;
            const isPos = chgPct >= 0;

            return (
              <div 
                key={tok.symbol}
                onClick={() => handleTradeAsset(tok.symbol)}
                className="p-4 rounded-xl border border-[#2B2313] bg-[#0E0C07]/80 hover:bg-[#16120A] hover:border-[#D4A017]/60 transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#1C160C] border border-[#3A2E16] flex items-center justify-center font-bold text-sm text-[#F5D061] group-hover:scale-105 transition-transform">
                      {tok.symbol.slice(0, 3)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-white text-sm">{tok.symbol}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#2A200F] text-[#F5D061] font-bold">
                          {tok.maxLeverage || 50}x
                        </span>
                      </div>
                      <span className="text-[11px] text-gray-400 font-mono">Perpetual</span>
                    </div>
                  </div>

                  <div className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono font-bold ${
                    isPos ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                  }`}>
                    {isPos ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    <span>{isPos ? "+" : ""}{chgPct.toFixed(2)}%</span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between pt-2 border-t border-[#1C160C]">
                  <div>
                    <span className="text-[10px] text-gray-500 font-mono uppercase block">Mark Price</span>
                    <span className="text-base font-black text-white font-mono">
                      ${px >= 1 ? px.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : px.toFixed(4)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-gray-500 font-mono uppercase block">24h Volume</span>
                    <span className="text-xs font-mono text-gray-300 font-bold">
                      {tok.volume24h ? String(tok.volume24h) : "$50.4M"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* HIGH-FIDELITY LIVE TERMINAL SHOWCASE */}
      <section className="relative z-10 py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#D4A017]/30 bg-[#16120A] text-[11px] font-mono font-bold text-[#F5D061] uppercase tracking-widest mb-3">
            <Terminal className="w-3.5 h-3.5" />
            Institutional Interface
          </div>
          <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
            Engineered for Precision & Speed
          </h2>
          <p className="text-sm text-gray-300 mt-2">
            Central Limit Order Book with microsecond order routing, deep book depth, and customizable risk controls.
          </p>
        </div>

        {/* Terminal Card Mockup */}
        <div className="rounded-2xl border border-[#3A2E16] bg-[#0A0C10] shadow-2xl shadow-black/80 overflow-hidden">
          
          {/* Terminal Top Bar */}
          <div className="flex flex-wrap items-center justify-between px-4 py-3 border-b border-[#221C11] bg-[#0D0F14] text-xs font-mono">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F5D061] animate-pulse" />
                <span className="font-black text-white text-sm">BTC-USD PERP</span>
                <span className="px-1.5 py-0.5 rounded bg-[#241B0A] text-[#F5D061] text-[10px] font-bold">50x</span>
              </div>
              <div className="hidden sm:flex items-center gap-4 text-[11px] text-gray-400">
                <div>Price: <span className="text-[#F5D061] font-bold">$94,520.50</span></div>
                <div>24h Chg: <span className="text-emerald-400 font-bold">+3.42%</span></div>
                <div>1h Funding: <span className="text-gray-200">0.0012%</span></div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={() => setTerminalTab("book")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  terminalTab === "book" ? "bg-[#241B0A] text-[#F5D061] border border-[#D4A017]/40" : "text-gray-400 hover:text-white"
                }`}
              >
                Order Book
              </button>
              <button 
                onClick={() => setTerminalTab("chart")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  terminalTab === "chart" ? "bg-[#241B0A] text-[#F5D061] border border-[#D4A017]/40" : "text-gray-400 hover:text-white"
                }`}
              >
                Candles
              </button>
            </div>
          </div>

          {/* Terminal Body */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            
            {/* Left/Main Visualizer */}
            <div className="lg:col-span-8 p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-[#221C11] bg-[#07080B] flex flex-col justify-between min-h-[340px]">
              
              {terminalTab === "book" ? (
                <div className="space-y-4">
                  <div className="flex justify-between items-center text-[10px] text-gray-500 font-mono uppercase">
                    <span>Price (USD)</span>
                    <span>Size (BTC)</span>
                    <span>Total ($)</span>
                  </div>

                  {/* Asks */}
                  <div className="space-y-1 font-mono text-xs">
                    <div className="flex justify-between items-center relative py-1">
                      <div className="absolute right-0 top-0 bottom-0 bg-rose-500/10 w-[65%]" />
                      <span className="text-rose-400 font-bold">94,545.00</span>
                      <span className="text-gray-300">2.418</span>
                      <span className="text-gray-400">$228,609</span>
                    </div>
                    <div className="flex justify-between items-center relative py-1">
                      <div className="absolute right-0 top-0 bottom-0 bg-rose-500/10 w-[42%]" />
                      <span className="text-rose-400 font-bold">94,538.50</span>
                      <span className="text-gray-300">1.542</span>
                      <span className="text-gray-400">$145,778</span>
                    </div>
                    <div className="flex justify-between items-center relative py-1">
                      <div className="absolute right-0 top-0 bottom-0 bg-rose-500/10 w-[88%]" />
                      <span className="text-rose-400 font-bold">94,525.00</span>
                      <span className="text-gray-300">3.890</span>
                      <span className="text-gray-400">$367,702</span>
                    </div>
                  </div>

                  {/* Spread Bar */}
                  <div className="py-2 px-3 my-2 rounded-lg bg-[#141008] border border-[#2B210F] flex items-center justify-between font-mono text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-black text-emerald-400">$94,520.50</span>
                      <span className="text-[10px] text-gray-400">Spread: $0.50</span>
                    </div>
                    <span className="text-[10px] text-[#F5D061] font-bold">0.00% Spread Impact</span>
                  </div>

                  {/* Bids */}
                  <div className="space-y-1 font-mono text-xs">
                    <div className="flex justify-between items-center relative py-1">
                      <div className="absolute right-0 top-0 bottom-0 bg-emerald-500/10 w-[78%]" />
                      <span className="text-emerald-400 font-bold">94,520.00</span>
                      <span className="text-gray-300">3.120</span>
                      <span className="text-gray-400">$294,902</span>
                    </div>
                    <div className="flex justify-between items-center relative py-1">
                      <div className="absolute right-0 top-0 bottom-0 bg-emerald-500/10 w-[55%]" />
                      <span className="text-emerald-400 font-bold">94,512.50</span>
                      <span className="text-gray-300">2.190</span>
                      <span className="text-gray-400">$206,982</span>
                    </div>
                    <div className="flex justify-between items-center relative py-1">
                      <div className="absolute right-0 top-0 bottom-0 bg-emerald-500/10 w-[92%]" />
                      <span className="text-emerald-400 font-bold">94,505.00</span>
                      <span className="text-gray-300">4.350</span>
                      <span className="text-gray-400">$411,096</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full py-12 text-center">
                  <BarChart3 className="w-12 h-12 text-[#F5D061] mb-3 animate-pulse" />
                  <span className="text-sm font-bold text-white uppercase tracking-wider">Interactive Live Charts</span>
                  <p className="text-xs text-gray-400 mt-1 max-w-xs">
                    Integrated TradingView candlesticks with technical indicators, multi-timeframe resolution, and depth profiles.
                  </p>
                </div>
              )}

              {/* Bottom Quick Bar */}
              <div className="pt-4 mt-4 border-t border-[#1C160C] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-gray-400">
                <div>Engine: <span className="text-white font-bold">Hyperliquid L1 CLOB</span></div>
                <div>Avg Latency: <span className="text-emerald-400 font-bold">&lt;10ms</span></div>
                <div>Gas Cost: <span className="text-[#F5D061] font-bold">$0.0000</span></div>
              </div>
            </div>

            {/* Right Order Form Mockup */}
            <div className="lg:col-span-4 p-4 sm:p-6 bg-[#0B0D12] flex flex-col justify-between">
              <div className="space-y-4">
                {/* Buy / Sell Tab */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#050608] border border-[#221C11]">
                  <button
                    onClick={() => setSimulatedOrderType("buy")}
                    className={`py-2 rounded-lg font-mono text-xs font-black uppercase transition-all cursor-pointer ${
                      simulatedOrderType === "buy" ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20" : "text-gray-400 hover:text-white"
                    }`}
                  >
                    Long / Buy
                  </button>
                  <button
                    onClick={() => setSimulatedOrderType("sell")}
                    className={`py-2 rounded-lg font-mono text-xs font-black uppercase transition-all cursor-pointer ${
                      simulatedOrderType === "sell" ? "bg-rose-500 text-black shadow-md shadow-rose-500/20" : "text-gray-400 hover:text-white"
                    }`}
                  >
                    Short / Sell
                  </button>
                </div>

                {/* Leverage Slider */}
                <div>
                  <div className="flex justify-between text-xs font-mono text-gray-400 mb-1.5">
                    <span>Leverage</span>
                    <span className="text-[#F5D061] font-bold">{simulatedLeverage}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={50}
                    value={simulatedLeverage}
                    onChange={(e) => setSimulatedLeverage(Number(e.target.value))}
                    className="w-full accent-[#F5D061] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-gray-500 mt-1">
                    <span>1x</span>
                    <span>10x</span>
                    <span>20x</span>
                    <span>50x</span>
                  </div>
                </div>

                {/* Order Input Preview */}
                <div className="space-y-2 font-mono">
                  <div className="p-2.5 rounded-xl bg-[#050608] border border-[#221C11]">
                    <div className="flex justify-between text-[10px] text-gray-500">
                      <span>Order Size</span>
                      <span>Margin: ${(1000 / simulatedLeverage).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm font-bold text-white pt-1">
                      <span>1,000</span>
                      <span className="text-gray-400 text-xs">USDC</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-6">
                <button
                  onClick={() => setActiveTab(ActiveTab.Perp)}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FFF0A0] via-[#F5D061] to-[#C89116] text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-[#F5D061]/20 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Launch Live Terminal</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* CORE PROTOCOL ADVANTAGES */}
      <section className="relative z-10 py-16 px-4 sm:px-6 max-w-7xl mx-auto border-t border-[#221C11]">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#D4A017]/30 bg-[#16120A] text-[11px] font-mono font-bold text-[#F5D061] uppercase tracking-widest mb-3">
            <Shield className="w-3.5 h-3.5" />
            Institutional Architecture
          </div>
          <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
            Why Professional Traders Choose HideDex
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          <div className="p-6 rounded-2xl border border-[#2B2313] bg-gradient-to-b from-[#110E08] to-[#08090D] hover:border-[#D4A017]/60 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-[#1F190C] border border-[#3A2E16] flex items-center justify-center text-[#F5D061] mb-5 group-hover:scale-110 transition-transform">
              <Zap className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white uppercase tracking-wide mb-2">
              Gasless EIP-712 Signing
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Sign trades instantly using standard Web3 signatures without paying Ethereum or Arbitrum gas fees on order lifecycle events.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#2B2313] bg-gradient-to-b from-[#110E08] to-[#08090D] hover:border-[#D4A017]/60 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-[#1F190C] border border-[#3A2E16] flex items-center justify-center text-[#F5D061] mb-5 group-hover:scale-110 transition-transform">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white uppercase tracking-wide mb-2">
              Audited Arbitrum Vaults
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Deposit and withdraw USDC via trustless smart contracts on Arbitrum One. HideDex never holds your keys or locks your funds.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#2B2313] bg-gradient-to-b from-[#110E08] to-[#08090D] hover:border-[#D4A017]/60 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-[#1F190C] border border-[#3A2E16] flex items-center justify-center text-[#F5D061] mb-5 group-hover:scale-110 transition-transform">
              <Cpu className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white uppercase tracking-wide mb-2">
              Hyperliquid L1 Engine
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Custom Tendermint-based L1 built specifically for high-throughput order matching, supporting over 20,000 operations per second.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#2B2313] bg-gradient-to-b from-[#110E08] to-[#08090D] hover:border-[#D4A017]/60 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-[#1F190C] border border-[#3A2E16] flex items-center justify-center text-[#F5D061] mb-5 group-hover:scale-110 transition-transform">
              <BarChart3 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white uppercase tracking-wide mb-2">
              Deep Central Limit Orderbook
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              True central order book matching ensures razor-thin spreads, transparent depth, and zero automated market maker slippage.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#2B2313] bg-gradient-to-b from-[#110E08] to-[#08090D] hover:border-[#D4A017]/60 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-[#1F190C] border border-[#3A2E16] flex items-center justify-center text-[#F5D061] mb-5 group-hover:scale-110 transition-transform">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white uppercase tracking-wide mb-2">
              Cross & Isolated Margin
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Maximize your capital efficiency across multiple perpetual positions with shared USDC collateral or strict isolated safety buffers.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#2B2313] bg-gradient-to-b from-[#110E08] to-[#08090D] hover:border-[#D4A017]/60 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-[#1F190C] border border-[#3A2E16] flex items-center justify-center text-[#F5D061] mb-5 group-hover:scale-110 transition-transform">
              <Terminal className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white uppercase tracking-wide mb-2">
              Developer & Algorithmic APIs
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Connect high-frequency market-making algorithms and automated trading bots via low-latency REST and WebSocket streaming feeds.
            </p>
          </div>

        </div>
      </section>

      {/* FUNCTIONAL VIP EARLY ACCESS WAITLIST SECTION */}
      <section id="waitlist" className="relative z-10 py-20 px-4 sm:px-6 max-w-5xl mx-auto">
        <div className="rounded-3xl border border-[#D4A017]/50 bg-gradient-to-b from-[#181309] via-[#0E0C07] to-[#08090D] p-6 sm:p-10 md:p-12 shadow-2xl shadow-[#F5D061]/5 relative overflow-hidden">
          
          {/* Background Glow */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-[#F5D061]/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#D4A017]/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl mx-auto text-center space-y-6">
            
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#D4A017]/40 bg-[#221A08] text-xs font-mono font-bold text-[#F5D061] uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              VIP Early Access Program
            </div>

            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight text-white leading-tight">
              Join the HideDex VIP Waitlist
            </h2>

            <p className="text-sm sm:text-base text-gray-300">
              Get priority execution queueing, <span className="text-[#F5D061] font-bold">0% maker fee rebates for 30 days</span>, exclusive Discord alpha tier access, and VIP rewards on <span className="text-white font-semibold">hidedex.com</span>.
            </p>

            {/* Live Counter */}
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#090B10] border border-[#2B2313] font-mono text-xs text-gray-300">
              <Users className="w-4 h-4 text-[#F5D061]" />
              <span>Live Queue: <strong className="text-white">{totalWaitlistCount.toLocaleString()}+ traders</strong> waiting</span>
            </div>

            {/* Form or Confirmed State */}
            {!waitlistSubmitted ? (
              <form onSubmit={handleJoinWaitlist} className="space-y-4 pt-2 text-left">
                <div>
                  <label className="block text-xs font-mono font-bold uppercase text-gray-400 mb-1.5">
                    Email Address <span className="text-[#F5D061]">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      placeholder="trader@domain.com"
                      value={waitlistEmail}
                      onChange={(e) => setWaitlistEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3.5 rounded-xl bg-[#08090D] border border-[#3A2E16] focus:border-[#F5D061] text-white text-sm font-mono placeholder:text-gray-600 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono font-bold uppercase text-gray-400 mb-1.5">
                    Web3 Wallet Address <span className="text-gray-600">(Optional for Priority Verification)</span>
                  </label>
                  <div className="relative">
                    <Wallet className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="0x... or EVM Address"
                      value={waitlistWallet || (walletAddress ? walletAddress : "")}
                      onChange={(e) => setWaitlistWallet(e.target.value)}
                      className="w-full pl-10 pr-4 py-3.5 rounded-xl bg-[#08090D] border border-[#3A2E16] focus:border-[#F5D061] text-white text-sm font-mono placeholder:text-gray-600 outline-none transition-colors"
                    />
                  </div>
                </div>

                {waitlistError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono">
                    {waitlistError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-4 rounded-xl bg-gradient-to-r from-[#FFF0A0] via-[#F5D061] to-[#C89116] text-black font-black text-sm uppercase tracking-wider shadow-xl shadow-[#F5D061]/20 hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Secure VIP Early Access</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              /* Success / Confirmed State */
              <div className="p-6 sm:p-8 rounded-2xl bg-[#090B10] border border-[#D4A017]/60 text-left space-y-6 animate-in fade-in zoom-in-95 duration-300">
                <div className="flex items-center justify-between pb-4 border-b border-[#221C11]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#221A08] border border-[#D4A017] flex items-center justify-center text-[#F5D061]">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-black text-white text-base">VIP Waitlist Spot Reserved</h4>
                      <p className="text-xs text-gray-400 font-mono">Status: Confirmed Priority Access</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-mono text-gray-500 uppercase block">Your Queue #</span>
                    <span className="text-xl font-black text-[#F5D061] font-mono">
                      #{waitlistPosition?.toLocaleString() || "1,248"}
                    </span>
                  </div>
                </div>

                {/* VIP Perks Card */}
                <div className="p-4 rounded-xl bg-[#141008] border border-[#3A2E16] space-y-2 text-xs font-mono">
                  <div className="text-[#F5D061] font-bold uppercase tracking-wide flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5" />
                    <span>Unlocked VIP Early Trader Perks:</span>
                  </div>
                  <ul className="space-y-1 text-gray-300 list-disc list-inside">
                    <li>30 Days of 0% Maker Fee Trading on hidedex.com</li>
                    <li>Priority sub-second order queuing channel</li>
                    <li>Private Discord Alpha VIP Trader role</li>
                  </ul>
                </div>

                {/* Referral Sharing */}
                <div>
                  <label className="block text-xs font-mono font-bold uppercase text-gray-400 mb-2">
                    Your Personal Referral Link (Bump Your Queue Position)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={`https://hidedex.com/?ref=HD-${waitlistPosition || 8429}`}
                      className="flex-grow px-3.5 py-2.5 rounded-xl bg-[#060709] border border-[#2B2313] text-gray-300 font-mono text-xs outline-none select-all"
                    />
                    <button
                      onClick={handleCopyReferral}
                      className="px-4 py-2.5 rounded-xl bg-[#F5D061] text-black font-bold text-xs font-mono uppercase hover:bg-[#FFE57F] transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedLink ? <Check className="w-4 h-4 text-black" /> : <Copy className="w-4 h-4 text-black" />}
                      <span>{copiedLink ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    onClick={handleShareTwitter}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#1D9BF0]/15 border border-[#1D9BF0]/30 hover:bg-[#1D9BF0]/25 text-[#1D9BF0] text-xs font-bold font-mono transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share on X</span>
                  </button>
                  <button
                    onClick={handleShareTelegram}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#2AABEE]/15 border border-[#2AABEE]/30 hover:bg-[#2AABEE]/25 text-[#2AABEE] text-xs font-bold font-mono transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share on Telegram</span>
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      </section>

      {/* FREQUENTLY ASKED QUESTIONS */}
      <section className="relative z-10 py-16 px-4 sm:px-6 max-w-4xl mx-auto border-t border-[#221C11]">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-gray-400 mt-1 font-mono">
            Everything you need to know about trading on HideDex
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <div 
              key={idx}
              className="rounded-xl border border-[#2B2313] bg-[#0E0C07] overflow-hidden transition-all"
            >
              <button
                onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                className="w-full p-4 sm:p-5 flex items-center justify-between text-left font-bold text-sm sm:text-base text-white hover:text-[#F5D061] transition-colors cursor-pointer"
              >
                <span>{faq.q}</span>
                <ChevronDown className={`w-4 h-4 text-[#F5D061] transition-transform duration-200 ${
                  activeFaq === idx ? "rotate-180" : ""
                }`} />
              </button>
              {activeFaq === idx && (
                <div className="px-4 sm:px-5 pb-5 text-xs sm:text-sm text-gray-300 font-normal leading-relaxed border-t border-[#1C160C] pt-3 animate-in fade-in duration-200">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-[#221C11] bg-[#050608] py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          
          {/* Brand Info */}
          <div className="md:col-span-1 space-y-3">
            <HideDexLogo size={32} showText={true} textSize="text-base" />
            <p className="text-xs text-gray-400 leading-relaxed">
              Institutional-grade decentralized exchange for perpetual contracts and spot assets with zero gas friction.
            </p>
            <div className="text-xs font-mono text-gray-400 pt-2 space-y-1">
              <div>Domain: <span className="text-[#F5D061] font-bold">hidedex.com</span></div>
              <div>Support: <a href="mailto:hidedex.com@gmail.com" className="text-gray-300 hover:text-[#F5D061] transition-colors">hidedex.com@gmail.com</a></div>
            </div>
          </div>

          {/* Exchange Links */}
          <div className="space-y-2">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-white">Exchange</h4>
            <ul className="space-y-1.5 text-xs text-gray-400 font-mono">
              <li>
                <button onClick={() => setActiveTab(ActiveTab.Perp)} className="hover:text-[#F5D061] transition-colors cursor-pointer">
                  Perpetual Trading (50x)
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab(ActiveTab.Spot)} className="hover:text-[#F5D061] transition-colors cursor-pointer">
                  Spot Markets
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab(ActiveTab.Markets)} className="hover:text-[#F5D061] transition-colors cursor-pointer">
                  Market Screener
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab(ActiveTab.Portfolio)} className="hover:text-[#F5D061] transition-colors cursor-pointer">
                  Portfolio & Analytics
                </button>
              </li>
            </ul>
          </div>

          {/* Protocols & Developers */}
          <div className="space-y-2">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-white">Developers</h4>
            <ul className="space-y-1.5 text-xs text-gray-400 font-mono">
              <li>
                <button onClick={() => setActiveTab(ActiveTab.Developers)} className="hover:text-[#F5D061] transition-colors cursor-pointer">
                  REST & WebSocket API
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab(ActiveTab.Help)} className="hover:text-[#F5D061] transition-colors cursor-pointer">
                  Documentation & Guides
                </button>
              </li>
              <li>
                <a href="#waitlist" className="hover:text-[#F5D061] transition-colors cursor-pointer">
                  VIP Early Access
                </a>
              </li>
            </ul>
          </div>

          {/* Security & Support */}
          <div className="space-y-2">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-white">Trust & Security</h4>
            <ul className="space-y-1.5 text-xs text-gray-400 font-mono">
              <li className="text-gray-400">Arbitrum One Smart Contracts</li>
              <li className="text-gray-400">Hyperliquid L1 Consensus</li>
              <li className="text-gray-400">EIP-712 Signature Security</li>
              <li>
                <a href="mailto:hidedex.com@gmail.com" className="text-[#F5D061] hover:underline">
                  hidedex.com@gmail.com
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="max-w-7xl mx-auto pt-6 border-t border-[#1C160C] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-gray-500">
          <div>
            &copy; 2026 HideDex. All rights reserved. <span className="text-gray-400">hidedex.com</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              All Systems Operational
            </span>
          </div>
        </div>
      </footer>
      </div>

    </div>
  );
};

export default LandingPage;

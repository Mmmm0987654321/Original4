/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HideDex - Official Landing Page
 * Matches official HideDex black & gold visual reference
 * Official Website: hidedex.com
 * Official Support: hidedex.com@gmail.com
 */

import React, { useState, useEffect, useCallback, useId } from "react";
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
  Mail,
  X
} from "lucide-react";
import { ActiveTab, TokenMetadata } from "../../types";
import { HideDexLogo } from "../common/HideDexLogo";
import { getUserLifetimeVolumeUsd } from "../../lib/hyperliquid";
import { getLighterLifetimeVolumeUsd } from "../../lib/lighter";

const SUPABASE_URL = "https://nqlzjregtvjspescfqcn.supabase.co";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

type EarlyAccessAccessState =
  | "idle"
  | "checking"
  | "none"
  | "pending"
  | "granted"
  | "error";

type WalletVolumeState = {
  hyperliquid: number | null;
  lighter: number | null;
  total: number | null;
  loading: boolean;
  error: string | null;
};

const formatVolumeDisplay = (val: number | null): string => {
  if (val === null) return "—";
  if (val === 0) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
};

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

  const [isEarlyAccessOpen, setIsEarlyAccessOpen] = useState(false);
  const [earlyAccessX, setEarlyAccessX] = useState("");
  const [earlyAccessEmail, setEarlyAccessEmail] = useState("");
  const [earlyAccessError, setEarlyAccessError] = useState("");
  const [earlyAccessState, setEarlyAccessState] =
    useState<EarlyAccessAccessState>("idle");
  const [earlyAccessQueuePosition, setEarlyAccessQueuePosition] =
    useState<number | null>(null);
  const [earlyAccessBusy, setEarlyAccessBusy] = useState(false);

  const [walletVolume, setWalletVolume] = useState<WalletVolumeState>({
    hyperliquid: null,
    lighter: null,
    total: null,
    loading: false,
    error: null,
  });

  const callEarlyAccessRpc = async (
    functionName: string,
    body: Record<string, unknown>
  ) => {
    if (!SUPABASE_ANON_KEY) {
      throw new Error("Early Access service is not configured.");
    }

    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/rpc/${functionName}`,
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );

    if (!response.ok) {
      throw new Error("Early Access request failed.");
    }

    return response.json();
  };

  const checkEarlyAccessStatus = useCallback(async (targetWallet: string) => {
    if (!targetWallet) return;
    const normalized = targetWallet.trim().toLowerCase();
    setEarlyAccessState("checking");
    setEarlyAccessError("");

    try {
      const data = await callEarlyAccessRpc("get_early_access_status", {
        p_wallet: normalized,
      });
      const record = Array.isArray(data) ? data[0] : data;
      if (!record || !record.access_status) {
        setEarlyAccessState("none");
        setEarlyAccessQueuePosition(null);
      } else if (record.access_status === "granted") {
        setEarlyAccessState("granted");
        setEarlyAccessQueuePosition(record.queue_position ?? null);
      } else if (record.access_status === "pending") {
        setEarlyAccessState("pending");
        setEarlyAccessQueuePosition(record.queue_position ?? null);
      } else {
        setEarlyAccessState("none");
        setEarlyAccessQueuePosition(null);
      }
    } catch {
      setEarlyAccessState("error");
    }
  }, []);

  const fetchWalletVolumes = useCallback(async (targetWallet: string) => {
    if (!targetWallet) return;
    setWalletVolume((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const [hlVol, lighterVol] = await Promise.all([
        getUserLifetimeVolumeUsd(targetWallet as `0x${string}`).catch(() => null),
        getLighterLifetimeVolumeUsd(targetWallet).catch(() => null),
      ]);

      let totalVol: number | null = null;
      if (hlVol !== null && lighterVol !== null) {
        totalVol = hlVol + lighterVol;
      } else if (hlVol !== null) {
        totalVol = hlVol;
      } else if (lighterVol !== null) {
        totalVol = lighterVol;
      }

      setWalletVolume({
        hyperliquid: hlVol,
        lighter: lighterVol,
        total: totalVol,
        loading: false,
        error: null,
      });
    } catch {
      setWalletVolume((prev) => ({
        ...prev,
        loading: false,
        error: "Unable to retrieve wallet volume.",
      }));
    }
  }, []);

  // Parallel wallet-first flow on connection / modal open
  useEffect(() => {
    if (!isEarlyAccessOpen || !walletConnected || !walletAddress) {
      if (!walletConnected) {
        setEarlyAccessState("idle");
        setEarlyAccessQueuePosition(null);
        setWalletVolume({
          hyperliquid: null,
          lighter: null,
          total: null,
          loading: false,
          error: null,
        });
      }
      return;
    }

    void checkEarlyAccessStatus(walletAddress);
    void fetchWalletVolumes(walletAddress);
  }, [isEarlyAccessOpen, walletConnected, walletAddress, checkEarlyAccessStatus, fetchWalletVolumes]);

  const handleEarlyAccessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEarlyAccessError("");

    if (!walletConnected || !walletAddress) {
      setEarlyAccessError("Please connect your wallet before submitting.");
      return;
    }

    const normalized = walletAddress.trim().toLowerCase();
    const xTrimmed = earlyAccessX.trim();
    const emailTrimmed = earlyAccessEmail.trim();

    if (!xTrimmed) {
      setEarlyAccessError("Please enter your X / Twitter username.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrimmed) || !emailTrimmed.toLowerCase().endsWith("@gmail.com")) {
      setEarlyAccessError("Please provide a valid Gmail address ending with @gmail.com.");
      return;
    }

    setEarlyAccessBusy(true);

    try {
      const data = await callEarlyAccessRpc("join_early_access", {
        p_wallet: normalized,
        p_x_username: xTrimmed,
        p_gmail: emailTrimmed.toLowerCase(),
      });

      const record = Array.isArray(data) ? data[0] : data;
      if (record?.access_status === "granted") {
        setEarlyAccessState("granted");
        setEarlyAccessQueuePosition(record.queue_position ?? null);
      } else if (record?.access_status === "pending") {
        setEarlyAccessState("pending");
        setEarlyAccessQueuePosition(record.queue_position ?? null);
      } else {
        setEarlyAccessState("pending");
        if (record?.queue_position) {
          setEarlyAccessQueuePosition(record.queue_position);
        }
      }
      void fetchWalletVolumes(walletAddress);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unable to submit Early Access right now.";
      setEarlyAccessError(msg);
    } finally {
      setEarlyAccessBusy(false);
    }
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
        <div className="w-full max-w-none bg-black m-0 p-0 leading-none">

          {/* IMAGE 1 + FLOATING OVERLAYS */}
          <div className="relative w-full max-w-none m-0 p-0 leading-none">
            <img
              src="https://nqlzjregtvjspescfqcn.supabase.co/storage/v1/object/public/Hide/6.png"
              alt="HideDex"
              className="block w-full max-w-none h-auto m-0 p-0 border-0"
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />

            {/* TOP-RIGHT LAUNCH APP BUTTON */}
            <div className="absolute top-2 right-2 z-40 pointer-events-auto">
              <button
                type="button"
                onClick={() => setActiveTab(ActiveTab.Perp)}
                className="whitespace-nowrap rounded-full bg-gradient-to-r from-[#FFF09A] via-[#F5C64D] to-[#D49B13] px-2.5 py-1.5 text-[9px] font-black text-black shadow-lg"
              >
                Launch App
              </button>
            </div>

            {/* EARLY ACCESS BUTTON POSITIONED BELOW 'YOUR FREEDOM YOUR PRIVACY' */}
            <div
              className="
                absolute
                left-1/2
                top-[49%]
                z-40
                -translate-x-1/2
                pointer-events-auto
              "
            >
              <button
                type="button"
                onClick={() => setIsEarlyAccessOpen(true)}
                className="
                  w-[42vw]
                  min-w-[145px]
                  max-w-[170px]
                  rounded-full
                  border
                  border-emerald-500/40
                  bg-black/90
                  px-5
                  py-2.5
                  text-xs
                  font-black
                  tracking-wide
                  text-white
                  shadow-lg
                  transition-transform
                  active:scale-[0.98]
                "
              >
                Early Access
              </button>
            </div>
          </div>

          {/* IMAGE 2 — NO GAP */}
          <img
            src="https://nqlzjregtvjspescfqcn.supabase.co/storage/v1/object/public/Hide/7.png"
            alt="HideDex Markets"
            className="block w-full max-w-none h-auto m-0 p-0 border-0 -mt-px"
            loading="eager"
            fetchPriority="auto"
            decoding="async"
          />

          {/* IMAGE 3 — NO GAP */}
          <img
            src="https://nqlzjregtvjspescfqcn.supabase.co/storage/v1/object/public/Hide/8.png"
            alt="HideDex Privacy"
            className="block w-full max-w-none h-auto m-0 p-0 border-0 -mt-px"
            loading="eager"
            fetchPriority="auto"
            decoding="async"
          />

          {/* IMAGE 4 — NO GAP */}
          <img
            src="https://nqlzjregtvjspescfqcn.supabase.co/storage/v1/object/public/Hide/9.png"
            alt="HideDex Mobile"
            className="block w-full max-w-none h-auto m-0 p-0 border-0 -mt-px"
            loading="eager"
            fetchPriority="auto"
            decoding="async"
          />

          {/* MOBILE PUBLIC FOOTER */}
          <footer className="w-full bg-white text-black border-t border-black/10 dark:bg-[#090B0F] dark:text-white dark:border-white/10 px-6 py-10 text-left">
            {/* BRAND HEADER */}
            <div className="mb-8">
              <h2 className="text-2xl font-black tracking-tight text-black dark:text-white">
                HIDEDEX
              </h2>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-400 font-medium">
                Trade Freely. Stay Private.
              </p>
            </div>

            {/* NAVIGATION COLUMNS GRID */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 text-xs mb-8">
              {/* PRODUCT */}
              <div>
                <h3 className="text-[11px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-3">
                  Product
                </h3>
                <ul className="space-y-2.5">
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.Perp)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Trade
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.Markets)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Markets
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.Rewards)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Earn
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.DeveloperCenter)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      API
                    </button>
                  </li>
                </ul>
              </div>

              {/* COMPANY */}
              <div>
                <h3 className="text-[11px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-3">
                  Company
                </h3>
                <ul className="space-y-2.5">
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.Introduction)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      About
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.Blog)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Blog
                    </button>
                  </li>
                  <li>
                    <span
                      aria-disabled="true"
                      title="Coming Soon"
                      className="text-gray-400 dark:text-gray-600 cursor-not-allowed"
                    >
                      Careers
                    </span>
                  </li>
                  <li>
                    <span
                      aria-disabled="true"
                      title="Coming Soon"
                      className="text-gray-400 dark:text-gray-600 cursor-not-allowed"
                    >
                      Brand Kit
                    </span>
                  </li>
                </ul>
              </div>

              {/* SUPPORT */}
              <div>
                <h3 className="text-[11px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-3">
                  Support
                </h3>
                <ul className="space-y-2.5">
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.Support)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Docs
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.Support)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Help Center
                    </button>
                  </li>
                  <li>
                    <span
                      aria-disabled="true"
                      title="Coming Soon"
                      className="text-gray-400 dark:text-gray-600 cursor-not-allowed"
                    >
                      Status
                    </span>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActiveTab(ActiveTab.Support)}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Contact
                    </button>
                  </li>
                  <li>
                    <a
                      href="mailto:hidedex.com@gmail.com"
                      className="text-[11px] text-gray-500 dark:text-gray-400 hover:underline break-all"
                    >
                      hidedex.com@gmail.com
                    </a>
                  </li>
                </ul>
              </div>

              {/* LEGAL */}
              <div>
                <h3 className="text-[11px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-3">
                  Legal
                </h3>
                <ul className="space-y-2.5">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        if (setSubLegalTab) setSubLegalTab("privacy");
                        setActiveTab(ActiveTab.Legal);
                      }}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        if (setSubLegalTab) setSubLegalTab("terms");
                        setActiveTab(ActiveTab.Legal);
                      }}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Terms
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        if (setSubLegalTab) setSubLegalTab("disclaimer");
                        setActiveTab(ActiveTab.Legal);
                      }}
                      className="text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Risk Disclosure
                    </button>
                  </li>
                </ul>
              </div>
            </div>

            {/* SOCIAL ROW */}
            <div className="pt-6 border-t border-gray-100 dark:border-gray-800 flex items-center gap-4 mb-6">
              {/* X / Twitter (Clickable) */}
              <a
                href="https://x.com/hidedex_com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800/80 flex items-center justify-center text-black dark:text-white hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                aria-label="X (Twitter) @hidedex_com"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>

              {/* Telegram (Coming Soon) */}
              <span
                aria-disabled="true"
                title="Coming Soon"
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800/80 flex items-center justify-center text-gray-400 dark:text-gray-600 cursor-not-allowed"
                aria-label="Telegram"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
                </svg>
              </span>

              {/* Discord (Coming Soon) */}
              <span
                aria-disabled="true"
                title="Coming Soon"
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800/80 flex items-center justify-center text-gray-400 dark:text-gray-600 cursor-not-allowed"
                aria-label="Discord"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                </svg>
              </span>

              {/* GitHub (Coming Soon) */}
              <span
                aria-disabled="true"
                title="Coming Soon"
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800/80 flex items-center justify-center text-gray-400 dark:text-gray-600 cursor-not-allowed"
                aria-label="GitHub"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
              </span>

              {/* YouTube (Coming Soon) */}
              <span
                aria-disabled="true"
                title="Coming Soon"
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800/80 flex items-center justify-center text-gray-400 dark:text-gray-600 cursor-not-allowed"
                aria-label="YouTube"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </span>
            </div>

            {/* COPYRIGHT */}
            <div className="text-[11px] text-gray-500 dark:text-gray-500">
              © 2026 HideDex. All rights reserved.
            </div>
          </footer>

        </div>
      </div>

      {/* EARLY ACCESS FULLSCREEN (MOBILE) / MODAL (DESKTOP) */}
      {isEarlyAccessOpen && (
        <div
          className="fixed inset-0 z-[100] bg-white dark:bg-[#090B0F] md:bg-black/65 md:flex md:items-center md:justify-center"
          onClick={() => setIsEarlyAccessOpen(false)}
        >
          <div
            className="relative w-screen h-[100dvh] max-w-none max-h-none rounded-none overflow-y-auto bg-white p-6 text-black dark:bg-[#090B0F] dark:text-white md:w-full md:max-w-[380px] md:h-auto md:max-h-[85dvh] md:rounded-[20px] md:p-5 md:dark:bg-[#0B0D10] md:shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Inner Content Container */}
            <div className="w-full max-w-md mx-auto">
              {/* Top-Right X Close Button */}
              <button
                type="button"
                onClick={() => setIsEarlyAccessOpen(false)}
                className="absolute right-4 top-4 rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-black dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Modal Title */}
              <div className="mb-4 pr-8 text-left">
                <h2 className="text-xl font-black tracking-tight text-black dark:text-white">
                  Early Access
                </h2>
                <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                  Join HideDex Early Access
                </p>
              </div>

              {/* Modal Content - Complete Form & Volume Shell */}
              <div className="space-y-4 text-left">
                {/* Volume Summary Cards - Always Shown */}
                <div className="rounded-xl border border-gray-200 bg-gray-50/80 p-3 dark:border-gray-800 dark:bg-[#12151B]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Wallet Volume
                    </span>
                    {walletConnected && walletAddress && (
                      <button
                        type="button"
                        onClick={() => void fetchWalletVolumes(walletAddress)}
                        disabled={walletVolume.loading}
                        className="flex items-center gap-1 text-[10px] font-medium text-gray-500 hover:text-black dark:text-gray-400 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                        title="Refresh Volume"
                      >
                        <RefreshCw className={`w-3 h-3 ${walletVolume.loading ? "animate-spin" : ""}`} />
                        <span>Refresh</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {/* Hyperliquid */}
                    <div className="rounded-lg bg-white p-2.5 border border-gray-200/80 dark:bg-[#0B0D10] dark:border-gray-800/80 text-left">
                      <div className="text-[9px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider truncate">
                        HYPERLIQUID
                      </div>
                      <div className="mt-1 text-xs font-mono font-bold text-black dark:text-white truncate">
                        {!walletConnected
                          ? "—"
                          : walletVolume.loading && walletVolume.hyperliquid === null
                          ? "—"
                          : formatVolumeDisplay(walletVolume.hyperliquid)}
                      </div>
                    </div>

                    {/* Lighter */}
                    <div className="rounded-lg bg-white p-2.5 border border-gray-200/80 dark:bg-[#0B0D10] dark:border-gray-800/80 text-left">
                      <div className="text-[9px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider truncate">
                        LIGHTER
                      </div>
                      <div className="mt-1 text-xs font-mono font-bold text-black dark:text-white truncate">
                        {!walletConnected
                          ? "—"
                          : walletVolume.loading && walletVolume.lighter === null
                          ? "—"
                          : formatVolumeDisplay(walletVolume.lighter)}
                      </div>
                    </div>

                    {/* Total Volume */}
                    <div className="rounded-lg bg-white p-2.5 border border-gray-200/80 dark:bg-[#0B0D10] dark:border-gray-800/80 text-left">
                      <div className="text-[9px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider truncate">
                        TOTAL VOLUME
                      </div>
                      <div className="mt-1 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 truncate">
                        {!walletConnected
                          ? "—"
                          : walletVolume.loading && walletVolume.total === null
                          ? "—"
                          : formatVolumeDisplay(walletVolume.total)}
                      </div>
                    </div>
                  </div>

                  {!walletConnected && (
                    <p className="mt-2 text-[10px] text-gray-500 dark:text-gray-400 text-left">
                      Connect your wallet to calculate your trading volume.
                    </p>
                  )}
                </div>

                {/* Step 1: Wallet Address */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Wallet Address <span className="text-emerald-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      placeholder="Connect wallet to populate address"
                      value={
                        walletConnected && walletAddress
                          ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
                          : ""
                      }
                      className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs font-mono text-gray-700 outline-none cursor-default placeholder:text-gray-400 dark:border-gray-800 dark:bg-[#12151B] dark:text-gray-300 dark:placeholder:text-gray-500"
                    />
                    {walletConnected && walletAddress ? (
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Wallet Connected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={onConnectWallet}
                        className="shrink-0 rounded-xl bg-black px-3.5 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-black cursor-pointer shadow-sm"
                      >
                        Connect Wallet
                      </button>
                    )}
                  </div>
                </div>

                {/* Status checks when wallet is connected */}
                {walletConnected && (
                  <>
                    {/* Checking status */}
                    {earlyAccessState === "checking" && (
                      <div className="flex items-center gap-2 py-3 px-1 text-xs text-gray-500 dark:text-gray-400">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                        <span>Checking Early Access registration...</span>
                      </div>
                    )}

                    {/* Status check error: Retry button */}
                    {earlyAccessState === "error" && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-left space-y-2">
                        <div className="text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                          Status Check Error
                        </div>
                        <p className="text-xs text-gray-700 dark:text-gray-300">
                          Unable to verify your Early Access status right now.
                        </p>
                        <button
                          type="button"
                          onClick={() => void checkEarlyAccessStatus(walletAddress)}
                          className="rounded-lg bg-black px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200 transition-colors cursor-pointer"
                        >
                          Retry Status
                        </button>
                      </div>
                    )}

                    {/* Pending state: Waitlist queue position */}
                    {earlyAccessState === "pending" && (
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-left space-y-1">
                        <div className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          EARLY ACCESS PENDING
                        </div>
                        <p className="text-xs font-bold text-gray-800 dark:text-gray-200">
                          Waitlist #{earlyAccessQueuePosition ?? "—"}
                        </p>
                        <p className="text-xs text-gray-600 dark:text-gray-400 pt-0.5">
                          Application already submitted.
                        </p>
                      </div>
                    )}

                    {/* Granted state: START TRADING button */}
                    {earlyAccessState === "granted" && (
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-left space-y-2.5">
                        <div className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          ACCESS GRANTED
                        </div>
                        <p className="text-xs text-gray-700 dark:text-gray-300">
                          Your connected wallet has HideDex Early Access.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEarlyAccessOpen(false);
                            setActiveTab(ActiveTab.Perp);
                          }}
                          className="w-full rounded-xl bg-black py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-lg hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200 transition-all cursor-pointer"
                        >
                          START TRADING
                        </button>
                      </div>
                    )}
                  </>
                )}

                {/* Show Steps 2 & 3 and Submit Button when not connected OR when wallet is connected but not yet submitted (earlyAccessState === "none") */}
                {(!walletConnected || earlyAccessState === "none") && (
                  <form
                    onSubmit={(e) => {
                      if (!walletConnected) {
                        e.preventDefault();
                        onConnectWallet();
                      } else {
                        void handleEarlyAccessSubmit(e);
                      }
                    }}
                    className="space-y-3.5 pt-1"
                  >
                    {/* Step 2: X / Twitter Username */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        X / Twitter Username <span className="text-emerald-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="@hidedex_com"
                        value={earlyAccessX}
                        onChange={(e) => {
                          setEarlyAccessX(e.target.value);
                          if (earlyAccessError) setEarlyAccessError("");
                        }}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-black placeholder:text-gray-400 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-gray-800 dark:bg-[#12151B] dark:text-white dark:placeholder:text-gray-500"
                      />
                    </div>

                    {/* Step 3: Gmail Address */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Gmail Address <span className="text-emerald-500">*</span>
                      </label>
                      <input
                        type="email"
                        placeholder="name@gmail.com"
                        value={earlyAccessEmail}
                        onChange={(e) => {
                          setEarlyAccessEmail(e.target.value);
                          if (earlyAccessError) setEarlyAccessError("");
                        }}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-black placeholder:text-gray-400 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-gray-800 dark:bg-[#12151B] dark:text-white dark:placeholder:text-gray-500"
                      />
                    </div>

                    {/* Error Message */}
                    {earlyAccessError && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-600 dark:text-rose-400">
                        {earlyAccessError}
                      </div>
                    )}

                    {/* Submit Button */}
                    <button
                      type={walletConnected ? "submit" : "button"}
                      onClick={!walletConnected ? onConnectWallet : undefined}
                      disabled={walletConnected && earlyAccessBusy}
                      className="w-full rounded-xl bg-black py-3 text-xs font-black uppercase tracking-wider text-white shadow-lg transition-transform active:scale-[0.99] hover:bg-gray-900 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-gray-100 cursor-pointer"
                    >
                      {!walletConnected
                        ? "Connect Wallet to Submit"
                        : earlyAccessBusy
                        ? "Submitting..."
                        : "Submit Early Access"}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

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
                <button onClick={() => setActiveTab(ActiveTab.DeveloperCenter)} className="hover:text-[#F5D061] transition-colors cursor-pointer">
                  REST & WebSocket API
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab(ActiveTab.Support)} className="hover:text-[#F5D061] transition-colors cursor-pointer">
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

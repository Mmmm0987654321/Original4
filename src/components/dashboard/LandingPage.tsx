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
import HideDexLandingPage from "./HideDexLandingPage";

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

  const handleLaunchApp = async () => {
    if (!walletConnected || !walletAddress) {
      setIsEarlyAccessOpen(true);
      return;
    }
    try {
      const data = await callEarlyAccessRpc("get_early_access_status", {
        p_wallet: walletAddress.trim().toLowerCase(),
      });
      const record = Array.isArray(data) ? data[0] : data;
      if (record?.access_status === "granted") {
        setEarlyAccessState("granted");
        setActiveTab(ActiveTab.Perp);
        return;
      }
    } catch {
      // Fail closed: never enter the trading app on network or RPC failure.
    }
    setIsEarlyAccessOpen(true);
  };

  return (
    <div className="relative min-h-screen bg-[#08090D] text-gray-100 font-sans selection:bg-[#F5D061]/30 selection:text-white overflow-x-hidden">
      
      <HideDexLandingPage
        onEarlyAccess={() => setIsEarlyAccessOpen(true)}
        onLaunchApp={handleLaunchApp}
      />

      {/* EARLY ACCESS FULLSCREEN (MOBILE) / MODAL (DESKTOP) */}
      {isEarlyAccessOpen && (
        <div
          className="fixed inset-0 z-[100] bg-[#090B0F] dark:bg-[#090B0F] md:bg-black/80 md:flex md:items-center md:justify-center"
          onClick={() => setIsEarlyAccessOpen(false)}
        >
          <div
            className="relative w-screen h-[100dvh] max-w-none max-h-none rounded-none overflow-y-auto bg-[#0B0D10] p-6 text-white dark:bg-[#090B0F] dark:text-white md:w-full md:max-w-[380px] md:h-auto md:max-h-[85dvh] md:rounded-[20px] md:p-5 md:dark:bg-[#0B0D10] md:shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Inner Content Container */}
            <div className="w-full max-w-md mx-auto">
              {/* Top-Right X Close Button */}
              <button
                type="button"
                onClick={() => setIsEarlyAccessOpen(false)}
                className="absolute right-4 top-4 rounded-full p-2 text-gray-500 hover:bg-gray-800 hover:text-white dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Modal Title */}
              <div className="mb-4 pr-8 text-left">
                <h2 className="text-xl font-black tracking-tight text-white dark:text-white">
                  Early Access
                </h2>
                <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                  Join HideDex Early Access
                </p>
              </div>

              {/* Modal Content - Complete Form & Volume Shell */}
              <div className="space-y-4 text-left">
                {/* Volume Summary Cards - Always Shown */}
                <div className="rounded-xl border border-gray-800 bg-[#12151B] p-3 dark:border-gray-800 dark:bg-[#12151B]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Wallet Volume
                    </span>
                    {walletConnected && walletAddress && (
                      <button
                        type="button"
                        onClick={() => void fetchWalletVolumes(walletAddress)}
                        disabled={walletVolume.loading}
                        className="flex items-center gap-1 text-[10px] font-medium text-gray-500 hover:text-white dark:text-gray-400 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                        title="Refresh Volume"
                      >
                        <RefreshCw className={`w-3 h-3 ${walletVolume.loading ? "animate-spin" : ""}`} />
                        <span>Refresh</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {/* Hyperliquid */}
                    <div className="rounded-lg bg-[#0B0D10] p-2.5 border border-gray-800/80 dark:bg-[#0B0D10] dark:border-gray-800/80 text-left">
                      <div className="text-[9px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider truncate">
                        HYPERLIQUID
                      </div>
                      <div className="mt-1 text-xs font-mono font-bold text-white dark:text-white truncate">
                        {!walletConnected
                          ? "—"
                          : walletVolume.loading && walletVolume.hyperliquid === null
                          ? "—"
                          : formatVolumeDisplay(walletVolume.hyperliquid)}
                      </div>
                    </div>

                    {/* Lighter */}
                    <div className="rounded-lg bg-[#0B0D10] p-2.5 border border-gray-800/80 dark:bg-[#0B0D10] dark:border-gray-800/80 text-left">
                      <div className="text-[9px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider truncate">
                        LIGHTER
                      </div>
                      <div className="mt-1 text-xs font-mono font-bold text-white dark:text-white truncate">
                        {!walletConnected
                          ? "—"
                          : walletVolume.loading && walletVolume.lighter === null
                          ? "—"
                          : formatVolumeDisplay(walletVolume.lighter)}
                      </div>
                    </div>

                    {/* Total Volume */}
                    <div className="rounded-lg bg-[#0B0D10] p-2.5 border border-gray-800/80 dark:bg-[#0B0D10] dark:border-gray-800/80 text-left">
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
                  <label className="block text-xs font-semibold text-gray-300 dark:text-gray-300 mb-1.5">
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
                      className="flex-1 rounded-xl border border-gray-800 bg-[#12151B] px-3 py-2.5 text-xs font-mono text-gray-300 outline-none cursor-default placeholder:text-gray-400 dark:border-gray-800 dark:bg-[#12151B] dark:text-gray-300 dark:placeholder:text-gray-500"
                    />
                    {walletConnected && walletAddress ? (
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Wallet Connected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={onConnectWallet}
                        className="shrink-0 rounded-xl bg-black px-3.5 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 dark:bg-[#0B0D10] dark:text-white cursor-pointer shadow-sm"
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
                        <p className="text-xs text-gray-300 dark:text-gray-300">
                          Unable to verify your Early Access status right now.
                        </p>
                        <button
                          type="button"
                          onClick={() => void checkEarlyAccessStatus(walletAddress)}
                          className="rounded-lg bg-black px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800 dark:bg-[#0B0D10] dark:text-white dark:hover:bg-gray-200 transition-colors cursor-pointer"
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
                        <p className="text-xs font-bold text-gray-200 dark:text-gray-200">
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
                        <p className="text-xs text-gray-300 dark:text-gray-300">
                          Your connected wallet has HideDex Early Access.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEarlyAccessOpen(false);
                            setActiveTab(ActiveTab.Perp);
                          }}
                          className="w-full rounded-xl bg-black py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-lg hover:bg-gray-800 dark:bg-[#0B0D10] dark:text-white dark:hover:bg-gray-200 transition-all cursor-pointer"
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
                      <label className="block text-xs font-semibold text-gray-300 dark:text-gray-300 mb-1">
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
                        className="w-full rounded-xl border border-gray-800 bg-[#12151B] px-3 py-2.5 text-xs text-white placeholder:text-gray-400 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-gray-800 dark:bg-[#12151B] dark:text-white dark:placeholder:text-gray-500"
                      />
                    </div>

                    {/* Step 3: Gmail Address */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-300 dark:text-gray-300 mb-1">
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
                        className="w-full rounded-xl border border-gray-800 bg-[#12151B] px-3 py-2.5 text-xs text-white placeholder:text-gray-400 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-gray-800 dark:bg-[#12151B] dark:text-white dark:placeholder:text-gray-500"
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
                      className="w-full rounded-xl bg-black py-3 text-xs font-black uppercase tracking-wider text-white shadow-lg transition-transform active:scale-[0.99] hover:bg-gray-900 disabled:opacity-60 dark:bg-[#0B0D10] dark:text-white dark:hover:bg-gray-800 cursor-pointer"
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
    </div>
  );
};

export default LandingPage;

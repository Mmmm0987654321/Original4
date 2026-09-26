/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from "react";
import { 
  Wallet, 
  Eye, 
  EyeOff, 
  ArrowUpRight, 
  ArrowDownRight, 
  ArrowRightLeft, 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  Loader2, 
  Coins, 
  Lock, 
  Unlock, 
  History, 
  TrendingUp, 
  Info,
  ChevronRight,
  Copy,
  Check,
  QrCode,
  Network,
  ArrowRight,
  ShieldAlert,
  KeyRound,
  Sparkles,
  Layers,
  Trash2,
  RefreshCw
} from "lucide-react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  PieChart, 
  Pie, 
  Cell 
} from "recharts";
import { motion, AnimatePresence } from "motion/react";
import { TokenMetadata, Position, OpenOrder } from "../../types";
import { useTrustShield } from "../../lib/TrustShieldManager";
import type { PnlTimeseries } from "../../lib/hyperliquid";

export interface HyperliquidNetwork {
  id: string;
  name: string;
  chain: string;
  icon?: string;
}

export interface HyperliquidToken {
  symbol: string;
  name: string;
  icon?: string;
  decimals: number;
  supportedNetworkIds?: string[];
}

export interface HyperliquidAccountStatus {
  isActive: boolean;
  isActivated?: boolean;
  userAddress: string;
  marginSummary: any;
  crossMarginSummary: any;
  withdrawable: string;
}

export interface HyperliquidTransaction {
  id: string;
  type: "DEPOSIT" | "WITHDRAWAL" | "TRANSFER" | "WITHDRAW";
  symbol: string;
  amount: number;
  estimatedReceive?: number;
  fee?: number;
  status: "SIGNING" | "BROADCASTING" | "CONFIRMED" | "FAILED" | "PENDING";
  confirmationCount?: number;
  totalConfirmationsRequired?: number;
  timestamp: string;
  hash?: string;
  txHash?: string;
  networkId?: string;
  explorerUrl?: string;
}

interface PortfolioPanelProps {
  walletConnected: boolean;
  walletAddress: string;
  balanceUSDC: number; // Perpetual cash balance
  realWalletUsdc?: number; // Real connected Web3 wallet USDC balance on Arbitrum
  onDeposit: (amount: number) => Promise<void> | void;
  onWithdraw: (amountUsd: string) => Promise<void> | void;
  onTransferUsdBetweenSpotAndPerp?: (args: {
    amountUsd: string;
    toPerp: boolean;
  }) => Promise<void> | void;
  withdrawableUsd?: number;
  spotAvailableUsdc?: number;
  mainPerpTransferAvailableUsd?: number;
  isPooledAccount?: boolean;
  accountModeKnown?: boolean;
  accountValueUsd?: number;
  accountStateError?: string | null;
  tradingStateReady?: boolean;
  spotBalancesHydrated?: boolean;
  positionsCount: number;
  tokens: TokenMetadata[];
  tokenBalances: Record<string, number>;
  positions?: Position[];
  openOrders?: OpenOrder[];
  onCancelOrder?: (id: string) => void;
  hlLedger?: any[];
  pnlTimeseries?: PnlTimeseries | null;
  lockedOrderMarginUsd?: number;
}

export default function PortfolioPanel({
  walletConnected,
  walletAddress,
  balanceUSDC,
  realWalletUsdc = 0,
  onDeposit,
  onWithdraw,
  onTransferUsdBetweenSpotAndPerp,
  withdrawableUsd = 0,
  spotAvailableUsdc = 0,
  mainPerpTransferAvailableUsd = 0,
  isPooledAccount = false,
  accountModeKnown = false,
  accountValueUsd,
  accountStateError = null,
  tradingStateReady = false,
  spotBalancesHydrated = false,
  positionsCount,
  tokens,
  tokenBalances,
  positions = [],
  openOrders = [],
  onCancelOrder,
  hlLedger = [],
  pnlTimeseries = null,
  lockedOrderMarginUsd = 0,
}: PortfolioPanelProps) {
  
  const hyperliquidAccountModeLabel =
    !tradingStateReady || !accountModeKnown
      ? "--"
      : isPooledAccount
        ? "Unified"
        : "Standard";

  // Copy-address visual feedback
  const [copiedText, setCopiedText] = useState<boolean>(false);

  // Load networks and tokens dynamically
  const [supportedNetworks, setSupportedNetworks] = useState<HyperliquidNetwork[]>([]);
  const [supportedTokens, setSupportedTokens] = useState<HyperliquidToken[]>([]);

  // Selected Network & Token inside Modals
  const [selectedNetwork, setSelectedNetwork] = useState<HyperliquidNetwork | null>(null);
  const [selectedToken, setSelectedToken] = useState<HyperliquidToken | null>(null);

  useEffect(() => {
    const network: HyperliquidNetwork = {
      id: "arbitrum",
      name: "Arbitrum One",
      chain: "arbitrum",
    };

    const token: HyperliquidToken = {
      symbol: "USDC",
      name: "USD Coin (Arbitrum Native)",
      decimals: 6,
      supportedNetworkIds: [
        "arbitrum",
      ],
    };

    setSupportedNetworks([
      network,
    ]);

    setSupportedTokens([
      token,
    ]);

    setSelectedNetwork(
      network
    );

    setSelectedToken(
      token
    );
  }, []);

  // Real-time USDC wallet balance state for in-app browser refresh
  const [localSpotUsdc, setLocalSpotUsdc] = useState<number | null>(null);
  const displayWalletUsdc = localSpotUsdc !== null ? localSpotUsdc : realWalletUsdc;

  // Trust Shield integration
  const { mode: trustShieldMode, isFieldHidden, toggleTempReveal, formatWalletAddress, setMode } = useTrustShield();
  const hideBalances = isFieldHidden("portfolio");

  // Local Funds lock state for Private & Anonymous Mode
  const [fundsUnlocked, setFundsUnlocked] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("privacy_unlocked") === "true" || sessionStorage.getItem("funds_unlocked") === "true";
    }
    return false;
  });

  const hasPassword = typeof window !== "undefined" && !!localStorage.getItem("privacyPasswordHash");
  const isLocked = (trustShieldMode === "PRIVATE" || trustShieldMode === "ANONYMOUS") && hasPassword && !fundsUnlocked;

  const [showFundsUnlockPopup, setShowFundsUnlockPopup] = useState(isLocked);

  // Sync state with changes to isLocked
  useEffect(() => {
    if (isLocked) {
      setShowFundsUnlockPopup(true);
    } else {
      setShowFundsUnlockPopup(false);
    }
  }, [isLocked]);

  const [passwordAttempt, setPasswordAttempt] = useState("");
  const [showPasswordAttempt, setShowPasswordAttempt] = useState(false);
  const [pwError, setPwError] = useState("");
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleResetPassword = () => {
    // 1. Clear privacy password and unlock status
    localStorage.removeItem("privacyPasswordHash");
    localStorage.removeItem("privacy_unlocked");
    sessionStorage.removeItem("funds_unlocked");
    setFundsUnlocked(false);

    // 2. Clear local encrypted trade, order, twap, and activity caches
    localStorage.removeItem("exchange_trade_history");
    localStorage.removeItem("exchange_open_orders");
    localStorage.removeItem("exchange_order_history");
    localStorage.removeItem("exchange_funding_history");
    localStorage.removeItem("exchange_twap_history");
    localStorage.removeItem("exchange_admin_activity_logs");

    // 3. Reset Trust Shield mode to Standard!
    setMode("STANDARD");

    setShowResetConfirm(false);
    setPasswordAttempt("");
    setPwError("");

    window.dispatchEvent(new CustomEvent("trading-notification", {
      detail: {
        title: "Trust Shield Reset",
        description: "Privacy password cleared and mode reset to Standard.",
        type: "success"
      }
    }));
  };

  // Sync state with sessionStorage changes or mode changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      setFundsUnlocked(localStorage.getItem("privacy_unlocked") === "true" || sessionStorage.getItem("funds_unlocked") === "true");
    }
  }, [trustShieldMode]);

  const handleUnlock = () => {
    const savedPw = localStorage.getItem("privacyPasswordHash") || "";
    if (passwordAttempt === savedPw) {
      localStorage.setItem("privacy_unlocked", "true");
      sessionStorage.setItem("funds_unlocked", "true");
      setFundsUnlocked(true);
      setPwError("");
      setPasswordAttempt("");
    } else {
      setPwError("Incorrect password. Please try again.");
    }
  };

  // Modal active states
  const [activeModal, setActiveModal] = useState<"DEPOSIT" | "WITHDRAW" | "TRANSFER" | null>(null);
  const [depositMode] = useState<"DIRECT_BRIDGE">("DIRECT_BRIDGE");
  const [amount, setAmount] = useState<string>("");
  const [destinationAddress, setDestinationAddress] = useState<string>("");
  const [transferDirection, setTransferDirection] = useState<"spot_to_perp" | "perp_to_spot">("spot_to_perp");
  const [txErrorMessage, setTxErrorMessage] = useState<string | null>(null);
  const [isDepositing, setIsDepositing] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);

  useEffect(() => {
    if (activeModal === "TRANSFER" && isPooledAccount) {
      setActiveModal(null);
      setAmount("");
    }
  }, [activeModal, isPooledAccount]);

  const customHistory: HyperliquidTransaction[] = useMemo(() => {
    if (!Array.isArray(hlLedger) || hlLedger.length === 0) return [];
    const mapped: HyperliquidTransaction[] = [];
    hlLedger.forEach((update: any, index: number) => {
      const delta = update?.delta || {};
      const rawType = String(delta.type || '').toLowerCase();
      if (rawType !== 'deposit' && rawType !== 'withdraw' && rawType !== 'withdrawal') {
        return;
      }
      const type: "DEPOSIT" | "WITHDRAW" = (rawType === 'withdraw' || rawType === 'withdrawal') ? "WITHDRAW" : "DEPOSIT";
      const amount = Number(delta.usdc ?? 0);
      const timestampMs = Number(update.time ?? 0);
      const hash = String(update.hash ?? '');
      const formattedTimestamp = timestampMs > 0 ? new Date(timestampMs).toLocaleString() : 'N/A';

      mapped.push({
        id: hash || `${type}:${timestampMs}:${index}`,
        type,
        symbol: "USDC",
        amount,
        fee: 0,
        status: "CONFIRMED",
        timestamp: formattedTimestamp,
        hash,
        txHash: hash,
        networkId: "Hyperliquid",
      });
    });
    return mapped;
  }, [hlLedger]);

  const toggleHideBalances = () => {
    toggleTempReveal("portfolio");
  };

  // Disconnected action handlers (clean frontend shell)
  const handleOnboardingActivation = async () => {};

  // Copy to clipboard helper
  const handleCopyAddress = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  // Filter tokens based on selected network compatibility
  const tokensForSelectedNetwork = useMemo(() => {
    if (!selectedNetwork) return supportedTokens;
    return supportedTokens.filter(t => t.supportedNetworkIds.includes(selectedNetwork.id));
  }, [selectedNetwork, supportedTokens]);

  // Auto-populate withdrawal destination address when modal opens
  useEffect(() => {
    if (activeModal === "WITHDRAW" && walletAddress && !destinationAddress) {
      setDestinationAddress(walletAddress);
    }
  }, [activeModal, walletAddress, destinationAddress]);

  // Adjust selected token if compatibility changes
  useEffect(() => {
    if (selectedNetwork && selectedToken) {
      const isSupported = selectedToken.supportedNetworkIds.includes(selectedNetwork.id);
      if (!isSupported && tokensForSelectedNetwork.length > 0) {
        setSelectedToken(tokensForSelectedNetwork[0]);
      }
    }
  }, [selectedNetwork, tokensForSelectedNetwork, selectedToken]);

  // --- REAL-TIME CALCULATIONS ---
  const spotUSDC = tokenBalances["USDC"] !== undefined ? tokenBalances["USDC"] : 0;

  const spotHoldingsList = useMemo(() => {
    return Object.entries(tokenBalances).map(([symbol, quantity]) => {
      const token = tokens.find(t => t.symbol === symbol);
      const price =
        typeof token?.price === "number" &&
        Number.isFinite(token.price)
          ? token.price
          : null;
      return {
        symbol,
        name: token ? token.name : symbol,
        quantity,
        price,
        valueUSD:
          price !== null
            ? quantity * price
            : null
      };
    });
  }, [tokenBalances, tokens]);

  const spotAltcoinsUSDValue = useMemo(() => {
    return spotHoldingsList.reduce((sum, item) => {
      if (typeof item.valueUSD === "number" && Number.isFinite(item.valueUSD)) {
        return sum + item.valueUSD;
      }
      return sum;
    }, 0);
  }, [spotHoldingsList]);

  const totalSpotBalance = spotUSDC + spotAltcoinsUSDValue;
  const perpCashBalance = balanceUSDC;

  const perpUnrealizedPnL = useMemo(() => {
    return (positions || []).reduce((sum, pos) => {
      const token = tokens.find(t => t.symbol === pos.symbol);
      const markPrice =
        typeof token?.price === "number" && Number.isFinite(token.price)
          ? token.price
          : null;
      if (markPrice === null) return sum;
      const isLong = pos.type === "LONG";
      const priceDiff = isLong ? markPrice - pos.entryPrice : pos.entryPrice - markPrice;
      return sum + (priceDiff * pos.size);
    }, 0);
  }, [tokens, positions]);

  const perpAccountValue =
    balanceUSDC + perpUnrealizedPnL;

  const baseUsdcPortfolioValue =
    balanceUSDC + perpUnrealizedPnL;

  const totalPortfolioValue =
    baseUsdcPortfolioValue +
    spotAltcoinsUSDValue;
  const availablePerpBalance = balanceUSDC;

  const lockedPositionMargin = useMemo(() => {
    return (positions || []).reduce((sum, pos) => sum + pos.margin, 0);
  }, [positions]);

  const lockedOrderMargin =
    Number.isFinite(
      lockedOrderMarginUsd,
    )
      ? Math.max(
          0,
          lockedOrderMarginUsd,
        )
      : 0;

  const totalLockedBalance = lockedPositionMargin + lockedOrderMargin;

  const shouldHideBalances = hideBalances || isLocked;

  // Format Helper
  const formatAmount = (val: number, isCurrency: boolean = true, decimals: number = 2) => {
    if (shouldHideBalances) return "••••••";
    const formatted = val.toLocaleString(undefined, { 
      minimumFractionDigits: decimals, 
      maximumFractionDigits: decimals 
    });
    return isCurrency ? `${formatted} USDC` : formatted;
  };

  const formatApproxUSD = (val: number | null) => {
    if (shouldHideBalances) return "≈ ••••••";
    if (val === null || typeof val !== "number" || !Number.isFinite(val)) return "--";
    return `≈ ${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
  };

  // Disconnected service layer dispatchers
  const handleDepositSubmit =
    async (
      e: React.FormEvent
    ) => {
      e.preventDefault();

      setTxErrorMessage("");

      if (
        !walletConnected ||
        !walletAddress
      ) {
        setTxErrorMessage(
          "Please connect a Web3 wallet first to execute deposit."
        );
        return;
      }

      const amt =
        parseFloat(amount);

      if (
        !Number.isFinite(amt) ||
        amt <= 0
      ) {
        setTxErrorMessage(
          "Please enter a valid deposit amount."
        );
        return;
      }

      if (amt < 6) {
        setTxErrorMessage(
          "Minimum deposit amount is 6 USDC."
        );
        return;
      }

      if (
        !selectedNetwork ||
        !selectedToken
      ) {
        setTxErrorMessage(
          "Please select network and token."
        );
        return;
      }

      if (
        selectedNetwork.id !==
          "arbitrum" ||
        selectedToken.symbol !==
          "USDC"
      ) {
        setTxErrorMessage(
          "Deposit supports Arbitrum Native USDC only."
        );
        return;
      }

      setIsDepositing(true);

      try {
        /*
         * Part 1 performs the real tested
         * Native USDC -> Bridge2 transaction.
         */
        await onDeposit(
          amt
        );

        setAmount("");
      } catch (
        err: any
      ) {
        setTxErrorMessage(
          err?.message
            ? String(err.message)
            : "Deposit transaction failed."
        );
      } finally {
        setIsDepositing(false);
      }
    };

  const handleWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxErrorMessage("");

    if (!walletConnected || !walletAddress) {
      setTxErrorMessage("Wallet not connected");
      return;
    }

    if (!tradingStateReady) {
      setTxErrorMessage("Trading state is loading, please wait...");
      return;
    }

    const trimmed = amount.trim();
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setTxErrorMessage("Please enter a valid withdrawal amount");
      return;
    }

    if (parsed > withdrawableUsd + 0.01) {
      setTxErrorMessage(`Amount exceeds withdrawable balance of ${withdrawableUsd.toFixed(2)} USDC`);
      return;
    }

    setIsWithdrawing(true);
    try {
      await onWithdraw(trimmed);
      setAmount("");
      setActiveModal(null);
    } catch (err: any) {
      const msg = err?.message ? String(err.message) : "Failed to execute withdrawal";
      setTxErrorMessage(msg);
    } finally {
      setIsWithdrawing(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxErrorMessage("");

    if (!walletConnected || !walletAddress) {
      setTxErrorMessage("Wallet not connected");
      return;
    }

    const isHydrated =
      transferDirection === "spot_to_perp"
        ? spotBalancesHydrated
        : tradingStateReady;

    if (!isHydrated) {
      setTxErrorMessage("Balance data is still loading, please wait...");
      return;
    }

    const trimmed = amount.trim();
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setTxErrorMessage("Please enter a valid transfer amount");
      return;
    }

    if (parsed < 1) {
      setTxErrorMessage("Minimum transfer amount is 1 USDC");
      return;
    }

    const available =
      transferDirection === "spot_to_perp"
        ? spotAvailableUsdc
        : mainPerpTransferAvailableUsd;

    if (parsed > available + 1e-9) {
      setTxErrorMessage(
        `Amount exceeds available ${transferDirection === "spot_to_perp" ? "Spot" : "Perpetual"} balance of ${available.toFixed(2)} USDC`
      );
      return;
    }

    if (!onTransferUsdBetweenSpotAndPerp) {
      setTxErrorMessage("Transfer handler not available");
      return;
    }

    setIsTransferring(true);
    try {
      await onTransferUsdBetweenSpotAndPerp({
        amountUsd: trimmed,
        toPerp: transferDirection === "spot_to_perp",
      });
      setAmount("");
      setActiveModal(null);
    } catch (err: any) {
      const msg = err?.message ? String(err.message) : "Failed to execute transfer";
      setTxErrorMessage(msg);
    } finally {
      setIsTransferring(false);
    }
  };

  // Visual Assets Allocation Chart Data
  const assetDistribution = useMemo(() => {
    const unifiedUsdc = Math.max(spotUSDC, balanceUSDC);
    return [
      { name: "USDC Collateral", value: Math.max(0, unifiedUsdc), color: "var(--color-profit)" },
      { name: "Spot Altcoins", value: Math.max(0, spotAltcoinsUSDValue), color: "var(--accent-primary)" },
      { name: "Unrealized Perp PnL", value: Math.max(0, Math.max(0, perpUnrealizedPnL)), color: "var(--accent-secondary)" }
    ];
  }, [spotUSDC, balanceUSDC, spotAltcoinsUSDValue, perpUnrealizedPnL]);

  // Capital Growth chart data reflecting verified portfolio valuation
  const performanceHistory = useMemo(() => {
    const history =
      pnlTimeseries?.allTime
        ?.accountValueHistory;

    if (!Array.isArray(history)) {
      return [];
    }

    return history
      .map(([timestamp, value]) => {
        const time =
          Number(timestamp);

        const val =
          Number(value);

        if (
          !Number.isFinite(time) ||
          !Number.isFinite(val)
        ) {
          return null;
        }

        return {
          date:
            new Date(time)
              .toLocaleDateString(),
          val,
        };
      })
      .filter(
        (
          item,
        ): item is {
          date: string;
          val: number;
        } => item !== null,
      );
  }, [pnlTimeseries]);

  return (
    <div className="space-y-6 text-brand-text font-sans bg-brand-bg p-1 md:p-4 rounded-3xl" id="funds-dashboard-master">
      
      <AnimatePresence mode="wait">
        {isLocked ? (
          <motion.div 
            key="dashboard-locked"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="bg-brand-surface border border-brand-border/60 rounded-3xl p-8 sm:p-12 text-center max-w-lg mx-auto space-y-6 shadow-2xl relative overflow-hidden"
            id="hl-locked-portfolio-container"
          >
            {/* Visual aesthetic backgrounds */}
            <div className="absolute -top-10 -right-10 w-40 h-40 bg-rose-500/5 rounded-full blur-2xl animate-pulse" />
            <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-rose-500/5 rounded-full blur-2xl animate-pulse" />
            
            <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-400 border border-rose-500/20 relative">
              <Lock className="w-8 h-8 animate-pulse" />
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-extrabold text-rose-400 uppercase tracking-widest font-mono bg-rose-500/10 px-3 py-1 rounded-full">
                Security Shield Active
              </span>
              <h2 className="text-2xl font-extrabold text-brand-text tracking-tight uppercase">
                Funds Portal Locked
              </h2>
              <p className="text-xs text-brand-muted max-w-sm mx-auto leading-relaxed">
                Your on-chain wallet addresses, deposit history, order cache, and asset balances are encrypted under {trustShieldMode === "ANONYMOUS" ? "Anonymous" : "Private"} Liquid L1 security protocols.
              </p>
            </div>

            <div className="pt-2">
              <button
                onClick={() => setShowFundsUnlockPopup(true)}
                className="w-full max-w-xs py-3.5 bg-rose-500 hover:bg-rose-400 text-black font-black text-xs uppercase tracking-wider rounded-2xl transition-all shadow-lg hover:shadow-rose-500/10 cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2 mx-auto"
                id="main-unlock-funds-btn"
              >
                <Unlock className="w-4 h-4" />
                <span>Unlock Funds Portal</span>
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="dashboard-body"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6"
          >
            
            {/* 1. TOP PORTFOLIO BANNER */}
            <div className="bg-brand-surface border border-brand-border/40 rounded-3xl p-6 md:p-8 relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6" id="portfolio-header-banner">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-brand-muted text-xs font-semibold tracking-wider uppercase">
                  <span>Total Value</span>
                  {trustShieldMode !== "PRIVATE" && (
                    <button 
                      onClick={toggleHideBalances} 
                      className="p-1 rounded-md hover:bg-brand-overlay-normal text-brand-text transition-colors cursor-pointer"
                      title={hideBalances ? "Show Balances" : "Hide Balances"}
                      id="toggle-balance-eye-btn"
                    >
                      {hideBalances ? <EyeOff className="w-4 h-4 text-brand-muted" /> : <Eye className="w-4 h-4 text-brand-primary" />}
                    </button>
                  )}
                </div>
                
                <div className="text-4xl md:text-5xl font-extrabold tracking-tight font-mono text-brand-text">
                  {!tradingStateReady
                    ? (shouldHideBalances ? "••••••" : "--")
                    : formatAmount(
                        typeof accountValueUsd === "number" && Number.isFinite(accountValueUsd)
                          ? accountValueUsd
                          : totalPortfolioValue,
                        true
                      )}
                </div>
                
                <div className="text-xs md:text-sm text-brand-muted font-mono font-semibold flex items-center gap-1">
                  {!tradingStateReady
                    ? (shouldHideBalances ? "••••••" : "--")
                    : formatApproxUSD(
                        typeof accountValueUsd === "number" && Number.isFinite(accountValueUsd)
                          ? accountValueUsd
                          : totalPortfolioValue
                      )}
                </div>
              </div>

              {/* Wallet Info */}
              <div className="flex flex-col gap-1.5 items-end text-right self-stretch md:self-auto justify-between">
                {(trustShieldMode === "PRIVATE" || trustShieldMode === "ANONYMOUS") && (
                  <div className="flex items-center gap-2 self-stretch md:self-auto justify-between md:justify-end">
                    {fundsUnlocked ? (
                      <button
                        onClick={() => {
                          localStorage.removeItem("privacy_unlocked");
                          sessionStorage.removeItem("funds_unlocked");
                          setFundsUnlocked(false);
                          setShowFundsUnlockPopup(true);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-xl hover:bg-rose-500/20 transition-all cursor-pointer shadow-sm animate-pulse"
                        id="manual-lock-funds-btn"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Lock Funds</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setShowFundsUnlockPopup(true);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-xl hover:bg-emerald-500/20 transition-all cursor-pointer shadow-sm"
                        id="manual-unlock-funds-btn"
                      >
                        <Unlock className="w-3 h-3 text-emerald-400" />
                        <span>Unlock Funds</span>
                      </button>
                    )}
                  </div>
                )}
                <div className="text-[11px] text-brand-muted font-mono mt-1">
                  Wallet: <span className="text-brand-text font-bold">{walletAddress ? formatWalletAddress(walletAddress) : "Not Connected"}</span>
                </div>
                <div className="text-[11px] text-brand-muted font-mono">
                  Account Type:{" "}
                  <span className="text-brand-text font-bold">
                    {hyperliquidAccountModeLabel}
                  </span>
                </div>
                {walletConnected && accountStateError && (
                  <div className="flex items-center gap-1.5 text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-lg mt-1 max-w-xs text-left" id="portfolio-account-state-error">
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-rose-400" />
                    <span className="truncate" title={accountStateError}>{accountStateError}</span>
                  </div>
                )}
              </div>
            </div>

            {/* 2. THE MAIN ACTION BUTTONS (Withdrawal | Deposit | Transfer) */}
            <div className="flex flex-row w-full gap-2 md:gap-4 justify-between" id="funds-action-buttons-row">
              {/* WITHDRAWAL BUTTON (FIRST) */}
              <button
                onClick={() => {
                  if (isLocked) {
                    setShowFundsUnlockPopup(true);
                    return;
                  }
                  setActiveModal("WITHDRAW");
                }}
                className="flex-1 py-2.5 md:py-3.5 px-3 md:px-6 rounded-xl md:rounded-2xl bg-success hover:opacity-90 text-brand-bg font-extrabold text-[10px] sm:text-xs md:text-sm uppercase tracking-wider transition-all duration-200 shadow-md flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer active:scale-[0.98] whitespace-nowrap text-center"
                id="withdraw-modal-trigger-btn"
              >
                <ArrowUpRight className="w-3.5 h-3.5 md:w-4 md:h-4 flex-shrink-0" />
                <span>Withdrawal</span>
              </button>

              {/* DEPOSIT BUTTON (SECOND) */}
              <button
                onClick={() => {
                  if (isLocked) {
                    setShowFundsUnlockPopup(true);
                    return;
                  }
                  setActiveModal("DEPOSIT");
                }}
                className="flex-1 py-2.5 md:py-3.5 px-3 md:px-6 rounded-xl md:rounded-2xl bg-accent hover:opacity-90 text-brand-bg font-extrabold text-[10px] sm:text-xs md:text-sm uppercase tracking-wider transition-all duration-200 shadow-md flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer active:scale-[0.98] whitespace-nowrap text-center"
                id="deposit-modal-trigger-btn"
              >
                <ArrowDownRight className="w-3.5 h-3.5 md:w-4 md:h-4 flex-shrink-0" />
                <span>Deposit</span>
              </button>

              {/* TRANSFER BUTTON (THIRD - ONLY FOR STANDARD ACCOUNT) */}
              {!isPooledAccount && (
                <button
                  onClick={() => {
                    if (isLocked) {
                      setShowFundsUnlockPopup(true);
                      return;
                    }
                    setActiveModal("TRANSFER");
                  }}
                  className="flex-1 py-2.5 md:py-3.5 px-3 md:px-6 rounded-xl md:rounded-2xl bg-brand-surface border border-brand-border/60 hover:bg-brand-overlay-normal text-brand-text font-extrabold text-[10px] sm:text-xs md:text-sm uppercase tracking-wider transition-all duration-200 shadow-md flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer active:scale-[0.98] whitespace-nowrap text-center"
                  id="transfer-modal-trigger-btn"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5 md:w-4 md:h-4 flex-shrink-0 text-accent" />
                  <span>Transfer</span>
                </button>
              )}
            </div>

            {/* 3. CORE BALANCE SHEET SHEET CARDS */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="balances-grid-display">
              
              <div className="lg:col-span-2 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  {/* SPOT BALANCE CARD */}
                  <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5 hover:border-accent/20 transition-all">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <span className="text-[10px] text-brand-muted font-bold uppercase tracking-wider block mb-1">Spot Balance</span>
                        <p className="text-2xl font-bold font-mono text-brand-text">
                          {formatAmount(totalSpotBalance)}
                        </p>
                        <span className="text-[10px] text-brand-muted font-mono block mt-1">
                          Spot Collateral + Altcoins
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-accent/10 text-accent">
                        <Coins className="w-5 h-5" />
                      </div>
                    </div>
                    
                    <div className="border-t border-brand-border/30 pt-3 space-y-2">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-brand-muted">Spot USDC:</span>
                        <span className="font-semibold text-brand-text">{formatAmount(spotUSDC)}</span>
                      </div>
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-brand-muted">Altcoin Holdings:</span>
                        <span className="font-semibold text-brand-text">${formatAmount(spotAltcoinsUSDValue, false)} USD</span>
                      </div>
                    </div>
                  </div>

                  {/* PERPETUAL BALANCE CARD */}
                  <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5 hover:border-success/20 transition-all">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <span className="text-[10px] text-brand-muted font-bold uppercase tracking-wider block mb-1">Perpetual Balance</span>
                        <p className="text-2xl font-bold font-mono text-success">
                          {formatAmount(perpAccountValue)}
                        </p>
                        <span className="text-[10px] text-brand-muted font-mono block mt-1">
                          Perp Collateral + Position P&L
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-success/10 text-success">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                    </div>
                    
                    <div className="border-t border-brand-border/30 pt-3 space-y-2">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-brand-muted">Margin Collateral:</span>
                        <span className="font-semibold text-brand-text">{formatAmount(perpCashBalance)}</span>
                      </div>
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-brand-muted">Unrealized P&L:</span>
                        <span className={`font-bold ${perpUnrealizedPnL >= 0 ? "text-success" : "text-brand-loss"}`}>
                          {perpUnrealizedPnL >= 0 ? "+" : ""}{formatAmount(perpUnrealizedPnL)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* DETAILED BUYING POWER CARD (AVAILABLE) */}
                  <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5 hover:border-brand-text/10 transition-all">
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2">
                        <Unlock className="w-4 h-4 text-success" />
                        <span className="text-[10px] text-brand-muted font-bold uppercase tracking-wider">Available Balance (Buying Power)</span>
                      </div>
                      <span className="text-[9px] bg-brand-overlay-normal px-2 py-0.5 rounded text-brand-muted font-mono">Perps</span>
                    </div>
                    <p className="text-2xl font-bold font-mono text-brand-text">
                      {formatAmount(availablePerpBalance)}
                    </p>
                    <p className="text-[10px] text-brand-muted leading-relaxed mt-2">
                      This represents your free margin to open new long/short perpetual contracts.
                    </p>
                  </div>

                  {/* LOCKED BALANCE CARD (RESERVED MARGIN) */}
                  <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5 hover:border-brand-text/10 transition-all">
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2">
                        <Lock className="w-4 h-4 text-yellow-500" />
                        <span className="text-[10px] text-brand-muted font-bold uppercase tracking-wider">Locked Balance (Escrow/Margin)</span>
                      </div>
                      <span className="text-[9px] bg-brand-overlay-normal px-2 py-0.5 rounded text-brand-muted font-mono">Locked</span>
                    </div>
                    <p className="text-2xl font-bold font-mono text-brand-text">
                      {formatAmount(totalLockedBalance)}
                    </p>
                    <div className="mt-2 flex justify-between text-[10px] text-brand-muted font-mono">
                      <span>Position Margin: {formatAmount(lockedPositionMargin)}</span>
                      <span>Orders Margin: {formatAmount(lockedOrderMargin)}</span>
                    </div>
                  </div>

                </div>

                {/* CAPITAL GROWTH TREND VISUALIZER */}
                {trustShieldMode !== "PRIVATE" && trustShieldMode !== "ANONYMOUS" && (
                  <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5">
                    <div className="flex justify-between items-center border-b border-brand-border/30 pb-3 mb-4">
                      <span className="text-xs font-bold text-brand-text uppercase tracking-wider flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-brand-primary" /> Capital Growth Trend
                      </span>
                      <span className="text-[9px] font-mono font-bold text-brand-muted uppercase tracking-wider bg-brand-overlay-subtle border border-brand-border/30 px-2 py-0.5 rounded">
                        Real-Time Performance
                      </span>
                    </div>

                    <div className="w-full h-48 md:h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={performanceHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.15}/>
                              <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <XAxis 
                            dataKey="date" 
                            stroke="var(--text-muted)" 
                            fontSize={10} 
                            fontFamily="monospace"
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis 
                            stroke="var(--text-muted)" 
                            fontSize={10} 
                            fontFamily="monospace"
                            tickLine={false}
                            axisLine={false}
                            domain={["auto", "auto"]}
                            tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                          />
                          <Tooltip
                            contentStyle={{ 
                              background: "var(--bg-secondary)", 
                              borderColor: "var(--border-brand)", 
                              borderRadius: "12px",
                              color: "var(--text-primary)"
                            }}
                            labelStyle={{ color: "var(--text-muted)", fontSize: "10px", fontFamily: "monospace" }}
                            itemStyle={{ color: "var(--text-primary)", fontSize: "11px", fontWeight: "bold" }}
                            formatter={(v: any) => [`$${parseFloat(v).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, "Portfolio Value"]}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="val" 
                            stroke="var(--accent-primary)" 
                            strokeWidth={2}
                            fillOpacity={1} 
                            fill="url(#colorGrowth)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

              </div>

              {/* COLUMN 3: ASSET ALLOCATION PIE & SPOT HOLDINGS */}
              <div className="space-y-6">
                
                {/* ASSET ALLOCATION PIE */}
                {trustShieldMode !== "PRIVATE" && trustShieldMode !== "ANONYMOUS" && (
                  <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5 flex flex-col justify-between">
                    <div>
                      <h3 className="text-brand-text text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-1.5">
                        Asset Allocation
                      </h3>
                      
                      <div className="w-full h-36 relative flex items-center justify-center select-none">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={assetDistribution}
                              cx="50%"
                              cy="50%"
                              innerRadius={40}
                              outerRadius={55}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              {assetDistribution.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute flex flex-col items-center justify-center">
                          <span className="text-[8px] text-brand-muted font-bold uppercase tracking-wider">Total</span>
                          <span className="text-xs font-extrabold text-brand-text font-mono">
                            {shouldHideBalances ? "••••" : `$${(totalPortfolioValue / 1000).toFixed(1)}k`}
                          </span>
                        </div>
                      </div>

                      {/* Labels */}
                      <div className="space-y-2 mt-4 border-t border-brand-border/20 pt-3">
                        {assetDistribution.map((asset, index) => {
                          const percentage = totalPortfolioValue > 0 ? (asset.value / totalPortfolioValue) * 100 : 0;
                          return (
                            <div key={index} className="flex items-center justify-between text-xs font-mono py-1 rounded">
                              <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: asset.color }} />
                                <span className="text-brand-muted">{asset.name}</span>
                              </div>
                              <div className="text-right">
                                <span className="text-brand-text font-bold">{formatAmount(asset.value)} ({percentage.toFixed(1)}%)</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* SPOT HOLDINGS TABLE */}
                <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5">
                  <h3 className="text-brand-text text-xs font-bold uppercase tracking-wider mb-3">
                    Spot Balances Holdings
                  </h3>
                  
                  <div className="space-y-3 font-mono">
                    {/* Spot USDC */}
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-brand-overlay-subtle border border-brand-border/30">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-brand-border flex items-center justify-center font-bold text-[10px] text-brand-text">
                          $
                        </div>
                        <div>
                          <span className="text-xs font-bold text-brand-text">USDC</span>
                          <span className="text-[9px] text-brand-muted block font-sans">USD Coin</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold text-brand-text block">
                          {formatAmount(spotUSDC, false)}
                        </span>
                        <span className="text-[10px] text-brand-muted block">
                          {formatApproxUSD(spotUSDC)}
                        </span>
                      </div>
                    </div>

                    {/* Other Spot assets */}
                    {spotHoldingsList.map((holding) => (
                      <div key={holding.symbol} className="flex items-center justify-between p-2.5 rounded-xl bg-brand-overlay-subtle border border-brand-border/30">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-brand-overlay-normal flex items-center justify-center font-bold text-[10px] text-brand-primary">
                            {holding.symbol[0]}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-brand-text">{holding.symbol}</span>
                            <span className="text-[9px] text-brand-muted block font-sans">{holding.name}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-bold text-brand-text block">
                            {shouldHideBalances ? "••••••" : holding.quantity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
                          </span>
                          <span className="text-[10px] text-brand-muted block">
                            {formatApproxUSD(holding.valueUSD)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>

            {/* 4. RECENT TRANSACTIONS / BRIDGE HISTORY (ANONYMOUS LIQUID L1 INTEGRATION STYLE) */}
            {trustShieldMode !== "PRIVATE" && trustShieldMode !== "ANONYMOUS" && (
              <>
                <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5" id="funds-history-section">
                  <div className="flex justify-between items-center border-b border-brand-border/30 pb-3 mb-4">
                    <span className="text-xs font-bold text-brand-text uppercase tracking-wider flex items-center gap-1.5">
                      <History className="w-4 h-4 text-brand-muted" /> Anonymous Liquid Bridge Transaction History
                    </span>
                    <span className="text-[9px] font-mono font-bold text-success uppercase tracking-wider bg-success/10 px-2.5 py-0.5 rounded">
                      Anonymous Liquid L1 Active
                    </span>
                  </div>

                  {customHistory.length === 0 ? (
                    <div className="text-center py-8 text-brand-muted text-xs">
                      No funding transactions or transfers recorded.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse font-mono text-xs">
                        <thead>
                          <tr className="border-b border-brand-border/30 text-brand-muted text-[10px] font-sans uppercase tracking-wider">
                            <th className="py-2.5 px-3">Transaction ID</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3">Asset</th>
                            <th className="py-2.5 px-3">Network</th>
                            <th className="py-2.5 px-3 text-right">Amount</th>
                            <th className="py-2.5 px-3">Fee</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Tx Hash</th>
                            <th className="py-2.5 px-3">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-border/10">
                          {customHistory.map((tx) => (
                            <tr key={tx.id} className="hover:bg-brand-overlay-subtle/5 transition-colors">
                              <td className="py-2.5 px-3 font-semibold text-brand-muted">{tx.id}</td>
                              <td className={`py-2.5 px-3 font-bold ${tx.type === "DEPOSIT" ? "text-accent" : tx.type === "WITHDRAW" ? "text-success" : "text-brand-sub"}`}>
                                {tx.type}
                              </td>
                              <td className="py-2.5 px-3 text-brand-text">{tx.symbol}</td>
                              <td className="py-2.5 px-3 text-brand-muted uppercase text-[10px]">{tx.networkId || "internal"}</td>
                              <td className="py-2.5 px-3 text-right font-bold text-brand-text">
                                {tx.type === "WITHDRAW" ? "-" : ""}{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-brand-muted">${tx.fee.toFixed(2)}</td>
                              <td className="py-2.5 px-3">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${tx.status === "CONFIRMED" ? "bg-success/10 text-success" : "bg-yellow-500/10 text-yellow-500"}`}>
                                  {tx.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-brand-muted font-sans text-[10px] truncate max-w-[100px]" title={tx.txHash}>
                                {tx.txHash ? tx.txHash : "N/A"}
                              </td>
                              <td className="py-2.5 px-3 text-brand-muted">{tx.timestamp}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 5. ARCHITECTURAL SERVICE LAYER BANNER */}
                <div className="bg-brand-surface border border-brand-border/40 p-5 rounded-2xl flex gap-3.5 leading-relaxed">
                  <Info className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-brand-text uppercase tracking-wider text-[10px]">Anonymous Liquid L1 Direct Bridge & Clearing Layer</p>
                    <p className="text-[11px] text-brand-muted leading-relaxed">
                      This interface connects directly to Anonymous Liquid L1 clearinghouse API & smart contracts for deposits, withdrawals, and clearing. Monitor transactions on Arbiscan or the Anonymous Liquid L1 block explorer.
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* 4b. ANONYMOUS MODE: ONLY SHOW OPEN POSITIONS AND OPEN ORDERS */}
            {trustShieldMode === "ANONYMOUS" && (
              <div className="space-y-6" id="anonymous-positions-orders-container">
                {/* OPEN POSITIONS */}
                <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5">
                  <h3 className="text-brand-text text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-accent" /> Open Positions ({positions.length})
                  </h3>
                  {positions.length === 0 ? (
                    <div className="text-center py-8 text-brand-muted text-xs">
                      No active positions held.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse font-mono text-xs">
                        <thead>
                          <tr className="border-b border-brand-border/30 text-brand-muted text-[10px] font-sans uppercase tracking-wider">
                            <th className="py-2.5 px-3">Market</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3">Leverage</th>
                            <th className="py-2.5 px-3 text-right">Size</th>
                            <th className="py-2.5 px-3 text-right">Entry Price</th>
                            <th className="py-2.5 px-3 text-right">Mark Price</th>
                            <th className="py-2.5 px-3 text-right">Unrealized PnL</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-border/10 text-brand-text">
                          {positions.map((pos) => {
                            const isLong = pos.type === "LONG";
                            const pnlColor = pos.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400";
                            return (
                              <tr key={pos.id} className="hover:bg-brand-overlay-subtle/5 transition-colors">
                                <td className="py-2.5 px-3 font-bold">{pos.symbol}-PERP</td>
                                <td className="py-2.5 px-3">
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isLong ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                                    {pos.type}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-brand-muted">{pos.leverage}x</td>
                                <td className="py-2.5 px-3 text-right font-bold">{pos.size}</td>
                                <td className="py-2.5 px-3 text-right">${pos.entryPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td className="py-2.5 px-3 text-right">${pos.markPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td className={`py-2.5 px-3 text-right font-bold ${pnlColor}`}>
                                  {pos.unrealizedPnl >= 0 ? "+" : ""}${pos.unrealizedPnl.toLocaleString(undefined, { minimumFractionDigits: 2 })} ({pos.unrealizedPnlPercent >= 0 ? "+" : ""}{pos.unrealizedPnlPercent.toFixed(2)}%)
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* OPEN ORDERS */}
                <div className="bg-brand-surface border border-brand-border/40 rounded-2xl p-5">
                  <h3 className="text-brand-text text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-1.5">
                    <History className="w-4 h-4 text-accent" /> Open Orders ({openOrders.length})
                  </h3>
                  {openOrders.length === 0 ? (
                    <div className="text-center py-8 text-brand-muted text-xs">
                      No open limit orders pending.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse font-mono text-xs">
                        <thead>
                          <tr className="border-b border-brand-border/30 text-brand-muted text-[10px] font-sans uppercase tracking-wider">
                            <th className="py-2.5 px-3">Market</th>
                            <th className="py-2.5 px-3">Side</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 text-right">Price</th>
                            <th className="py-2.5 px-3 text-right">Size</th>
                            <th className="py-2.5 px-3 text-right">Filled</th>
                            <th className="py-2.5 px-3 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-border/10 text-brand-text">
                          {openOrders.map((ord) => {
                            const isBuy = ord.side === "BUY";
                            const normalizeKey = (value?: string | null) =>
                              String(value ?? "").trim().toUpperCase();

                            const orderTpsl = ord.tpsl;
                            const orderTriggerPx = ord.triggerPrice;
                            const isTpSlOrder =
                              orderTpsl === "tp" ||
                              orderTpsl === "sl" ||
                              (
                                typeof orderTriggerPx === "number" &&
                                Number.isFinite(orderTriggerPx) &&
                                orderTriggerPx > 0
                              );

                            const orderCoin = ord.sourceCoin || ord.symbol;
                            const posForOrder = isTpSlOrder
                              ? (positions || []).find(
                                  (p) =>
                                    normalizeKey(p.sourceCoin || p.symbol) ===
                                    normalizeKey(orderCoin)
                                )
                              : undefined;

                            const rawSize =
                              typeof ord.size === "number" &&
                              Number.isFinite(ord.size)
                                ? ord.size
                                : 0;

                            const numericPositionSize =
                              typeof posForOrder?.size === "number" &&
                              Number.isFinite(posForOrder.size)
                                ? Math.abs(posForOrder.size)
                                : 0;

                            const rawPositionSize =
                              Math.abs(
                                parseFloat(
                                  posForOrder?.rawSzi ?? "0"
                                )
                              ) || 0;

                            const positionSize =
                              numericPositionSize > 0
                                ? numericPositionSize
                                : rawPositionSize;

                            const displaySize =
                              isTpSlOrder &&
                              rawSize === 0 &&
                              positionSize > 0
                                ? positionSize
                                : rawSize;

                            const displayPrice =
                              isTpSlOrder &&
                              typeof orderTriggerPx === "number" &&
                              Number.isFinite(orderTriggerPx) &&
                              orderTriggerPx > 0
                                ? orderTriggerPx
                                : ord.price;

                            const displayType =
                              orderTpsl === "tp"
                                ? "Take Profit"
                                : orderTpsl === "sl"
                                  ? "Stop Loss"
                                  : ord.type;

                            return (
                              <tr key={ord.id} className="hover:bg-brand-overlay-subtle/5 transition-colors">
                                <td className="py-2.5 px-3 font-bold">{ord.symbol}-PERP</td>
                                <td className="py-2.5 px-3">
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isBuy ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                                    {ord.side}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-brand-muted uppercase">{displayType}</td>
                                <td className="py-2.5 px-3 text-right font-bold">
                                  <span className="inline-flex items-center justify-end gap-1.5">
                                    <span>${displayPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                    {isTpSlOrder && (
                                      <span className="text-[8px] px-1 py-0.2 rounded bg-violet-500/10 text-violet-400 font-bold border border-violet-500/20 uppercase">
                                        Trigger
                                      </span>
                                    )}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right">{displaySize}</td>
                                <td className="py-2.5 px-3 text-right">
                                  {typeof ord.filled === "number"
                                    ? `${ord.filled.toFixed(1)}%`
                                    : "--"}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    onClick={() => onCancelOrder?.(ord.id)}
                                    className="p-1 rounded text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                    title="Cancel Order"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

          </motion.div>
        )}
      </AnimatePresence>

      {/* --- COMPACT PASSWORD UNLOCK MODAL OVERLAY --- */}
      <AnimatePresence>
        {isLocked && showFundsUnlockPopup && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-[2px]">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.3 }}
              className="relative bg-brand-surface border border-brand-border/80 rounded-2xl max-w-[360px] md:max-w-[460px] w-full p-6 sm:p-7 shadow-2xl flex flex-col space-y-4"
              id="funds-lock-screen-modal"
            >
              <button
                onClick={() => setShowFundsUnlockPopup(false)}
                className="absolute right-4 top-4 text-gray-400 hover:text-brand-text cursor-pointer p-1 rounded-lg hover:bg-brand-overlay-normal border border-transparent"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="mx-auto w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-400 border border-rose-500/20">
                <Lock className="w-5 h-5 animate-pulse" />
              </div>

              <div className="space-y-1 text-center">
                <h3 className="text-sm font-black text-brand-text tracking-tight uppercase">
                  Unlock Funds Portal
                </h3>
                <p className="text-[11px] text-brand-muted leading-relaxed">
                  Enter your local security password to decrypt balances and authorize trading.
                </p>
              </div>

              {/* Reset Password form or Verify Password form */}
              {showResetConfirm ? (
                <div className="space-y-3" id="funds-reset-view">
                  <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-xl space-y-1.5">
                    <div className="flex items-center gap-1.5 text-rose-400 text-[11px] font-bold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Reset Password?</span>
                    </div>
                    <p className="text-[10px] text-gray-400 leading-normal">
                      Resetting will permanently delete your privacy password and clear the local encrypted trade, order, and activity history caches.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowResetConfirm(false)}
                      className="flex-1 py-2 bg-brand-bg hover:bg-brand-overlay-subtle border border-brand-border text-gray-400 font-extrabold text-[10px] uppercase tracking-wider rounded-lg transition-all cursor-pointer text-center"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      className="flex-1 py-2 bg-rose-500 hover:bg-rose-400 text-black font-black text-[10px] uppercase tracking-wider rounded-lg transition-all cursor-pointer text-center"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5" id="funds-verify-view">
                  <div className="space-y-1 text-left">
                    <label className="text-[9px] font-black uppercase tracking-wider text-gray-400 font-mono">
                      Security Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPasswordAttempt ? "text" : "password"}
                        value={passwordAttempt}
                        onChange={(e) => {
                          setPasswordAttempt(e.target.value);
                          setPwError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            const savedPw = localStorage.getItem("privacyPasswordHash") || "";
                            if (passwordAttempt === savedPw) {
                              localStorage.setItem("privacy_unlocked", "true");
                              sessionStorage.setItem("funds_unlocked", "true");
                              setFundsUnlocked(true);
                              setShowFundsUnlockPopup(false);
                              setPasswordAttempt("");
                              setPwError("");
                            } else {
                              setPwError("Incorrect password. Please try again.");
                            }
                          }
                        }}
                        placeholder="••••••••••••"
                        className="w-full bg-black/40 border border-brand-border hover:border-brand-text/30 rounded-xl pl-3 pr-10 py-2 text-xs font-mono text-brand-text focus:outline-none focus:ring-1 focus:ring-rose-500/50 focus:border-rose-500/50 transition-all text-left"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswordAttempt(!showPasswordAttempt)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-brand-text cursor-pointer"
                      >
                        {showPasswordAttempt ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    {pwError && (
                      <p className="text-[9px] font-mono font-bold text-rose-400 mt-0.5 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{pwError}</span>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const savedPw = localStorage.getItem("privacyPasswordHash") || "";
                      if (passwordAttempt === savedPw) {
                        localStorage.setItem("privacy_unlocked", "true");
                        sessionStorage.setItem("funds_unlocked", "true");
                        setFundsUnlocked(true);
                        setShowFundsUnlockPopup(false);
                        setPasswordAttempt("");
                        setPwError("");
                      } else {
                        setPwError("Incorrect password. Please try again.");
                      }
                    }}
                    className="w-full py-2 bg-rose-500 hover:bg-rose-400 active:scale-[0.98] text-black font-black text-[10px] uppercase tracking-wider rounded-lg transition-all shadow-md flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Verify & Unlock</span>
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setShowResetConfirm(true)}
                      className="text-[9px] font-bold text-rose-400 hover:text-rose-300 underline cursor-pointer"
                    >
                      Forgot / Reset Password?
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- RE-DESIGNED ASYNCHRONOUS TRANSACTION DIALOGS --- */}
      <AnimatePresence>
        {activeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs">
            
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0" 
              onClick={() => setActiveModal(null)} 
            />

            {/* Dialog Panel */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              transition={{ type: "spring", duration: 0.25 }}
              className="relative bg-brand-surface border border-brand-border rounded-2xl max-w-[390px] sm:max-w-[520px] md:max-w-[620px] lg:max-w-[700px] w-full p-4 sm:p-7 shadow-2xl flex flex-col max-h-[88vh] md:max-h-[92vh] overflow-hidden"
            >
              {/* Close Icon */}
              <button 
                onClick={() => setActiveModal(null)}
                className="absolute top-3.5 right-3.5 p-1 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-overlay-normal cursor-pointer z-10"
                id="modal-close-btn"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Scrollable Modal Container */}
              <div className="overflow-y-auto pr-0.5 space-y-3.5 scrollbar-thin flex-1 max-h-full">

                   {/* --- COMPACT DEPOSIT FORM --- */}
                   {activeModal === "DEPOSIT" && (
                     <div className="space-y-3.5" id="hl-deposit-form">
                       
                       {/* HEADER */}
                       <div className="space-y-0.5">
                         <span className="text-[9px] text-accent font-bold uppercase tracking-widest block font-mono">
                           Official Hyperliquid Gateway
                         </span>
                         <h3 className="text-base font-black text-brand-text tracking-tight">
                           Deposit Collateral
                         </h3>
                       </div>

                       {/* WALLET & NETWORK INDICATOR BADGE */}
                       <div className="bg-brand-bg/80 border border-brand-border/60 rounded-xl p-2 flex items-center justify-between text-[10px] font-mono">
                         <div className="flex items-center gap-1.5">
                           <span className={`w-2 h-2 rounded-full ${walletConnected && walletAddress ? "bg-success animate-pulse" : "bg-warning"}`} />
                           <span className="text-brand-text font-bold">
                             {walletConnected && walletAddress ? `Connected: ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` : "⚠️ Wallet Not Connected"}
                           </span>
                         </div>
                         <div
                           className="text-[9px] px-2 py-0.5 rounded bg-accent/10 text-accent font-bold border border-accent/40 flex items-center gap-1"
                         >
                           <span>Arbitrum (42161)</span>
                           <RefreshCw className="w-2.5 h-2.5" />
                         </div>
                       </div>

                       {txErrorMessage && (
                         <div className="bg-brand-loss/10 border border-brand-loss/30 text-brand-loss text-[10px] p-2 rounded-lg flex gap-1.5 items-center font-mono">
                           <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                           <span className="leading-tight">{txErrorMessage}</span>
                         </div>
                       )}

                       <form onSubmit={handleDepositSubmit} className="space-y-3">
                         {/* 1. LOCKED NETWORK DISPLAY */}
                         <div className="space-y-1">
                           <label className="text-[9px] text-brand-muted font-bold uppercase tracking-wider block">
                             Network
                           </label>
                           <div className="py-1.5 px-3 rounded-lg text-[10px] font-bold border font-mono bg-accent/10 border-accent text-brand-text flex items-center justify-between">
                             <div className="flex items-center gap-1.5">
                               <Network className="w-3.5 h-3.5 text-accent" />
                               <span>Arbitrum One</span>
                             </div>
                             <span className="text-[9px] text-accent font-mono font-bold">Chain ID: 42161</span>
                           </div>
                         </div>

                           {/* 2. SELECT TOKEN (DYNAMIC WITH SKELETON LOADER) */}
                           <div className="space-y-1">
                             <label className="text-[9px] text-brand-muted font-bold uppercase tracking-wider block">
                               Asset Token
                             </label>
                             {tokensForSelectedNetwork.length === 0 ? (
                               <div className="flex gap-1.5 animate-pulse">
                                 <div className="h-6 flex-1 bg-brand-border/20 rounded-lg" />
                                 <div className="h-6 flex-1 bg-brand-border/20 rounded-lg" />
                               </div>
                             ) : (
                               <div className="flex gap-1.5">
                                 {tokensForSelectedNetwork.map((t) => (
                                   <button
                                     key={t.symbol}
                                     type="button"
                                     onClick={() => setSelectedToken(t)}
                                     className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold border transition-all flex items-center justify-center cursor-pointer ${selectedToken?.symbol === t.symbol ? "bg-brand-bg border-accent text-brand-text" : "bg-brand-bg border-brand-border/40 text-brand-muted hover:border-brand-text"}`}
                                   >
                                     <span>{t.symbol}</span>
                                     
                                   </button>
                                 ))}
                               </div>
                             )}
                           </div>

                           {/* 3. AMOUNT FIELD & PRESETS */}
                           <div className="space-y-1">
                             <div className="flex justify-between items-center text-[9px] text-brand-muted font-bold uppercase tracking-wider">
                               <label>Amount</label>
                               <span className="font-mono text-brand-sub">Wallet: ${walletConnected ? realWalletUsdc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"} USDC</span>
                             </div>
                             <div className="relative">
                               <input
                                 type="number"
                                 step="any"
                                 value={amount}
                                 onChange={(e) => {
                                   setAmount(e.target.value);
                                   setTxErrorMessage("");
                                 }}
                                 placeholder="Min 6 USDC"
                                 className="w-full bg-brand-bg border border-brand-border rounded-lg px-2.5 py-1.5 text-xs font-mono text-brand-text focus:outline-none focus:border-accent pr-12"
                                 autoFocus
                                 required
                               />
                               <span className="absolute right-2.5 top-1.5 text-[10px] font-mono font-bold text-brand-muted">{selectedToken?.symbol || "USDC"}</span>
                             </div>
                             {/* Percentage presets */}
                             <div className="flex gap-1">
                               {[25, 50, 75, 100].map((pct) => (
                                 <button
                                   key={pct}
                                   type="button"
                                   onClick={() => {
                                     setAmount(((realWalletUsdc * pct) / 100).toFixed(2));
                                     setTxErrorMessage("");
                                   }}
                                   className="flex-1 py-1 rounded-md text-[9px] font-mono font-bold bg-brand-bg hover:bg-brand-overlay-normal border border-brand-border/60 text-brand-text transition-colors cursor-pointer text-center"
                                 >
                                   {pct}%
                                 </button>
                               ))}
                             </div>
                           </div>

                           {/* 4. FEE SUMMARY BREAKDOWN */}
                           <div className="border border-brand-border/40 bg-brand-bg/40 rounded-xl p-2.5 font-mono text-[10px] space-y-1">
                             <div className="flex justify-between text-brand-muted">
                               <span>Deposit Fee:</span>
                               <span className="text-brand-text font-bold">0.00 USDC (Free)</span>
                             </div>
                             <div className="flex justify-between text-brand-text font-bold border-t border-brand-border/10 pt-1">
                               <span>Est. Receive:</span>
                               <span className="text-success font-bold">
                                 {amount && parseFloat(amount) >= 6 ? parseFloat(amount).toFixed(2) : "0.00"} {selectedToken?.symbol || "USDC"}
                               </span>
                             </div>
                           </div>

                           {/* SUBMIT BUTTON */}
                           <button
                             type="submit"
                             disabled={Boolean(
                                isDepositing ||
                                !amount ||
                                !Number.isFinite(
                                  parseFloat(amount)
                                ) ||
                                parseFloat(amount) < 6
                              )}
                             className="w-full py-2.5 bg-accent hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-brand-bg font-black text-xs uppercase tracking-wider rounded-lg transition-all shadow-md active:scale-98 cursor-pointer text-center flex items-center justify-center gap-1.5"
                           >
                             {isDepositing && (
                                <Loader2
                                  className="w-3.5 h-3.5 animate-spin"
                                />
                              )}

                              <span>
                                {isDepositing
                                  ? "Submitting..."
                                  : "Execute Deposit"}
                              </span>
                             {!isDepositing && (
                                <ArrowRight
                                  className="w-3.5 h-3.5"
                                />
                              )}
                           </button>
                         </form>

                     </div>
                   )}

                    {/* --- COMPACT WITHDRAW FORM --- */}
                    {activeModal === "WITHDRAW" && (
                     <form onSubmit={handleWithdrawalSubmit} className="space-y-3.5" id="hl-withdrawal-form">
                       
                       {/* HEADER */}
                       <div className="space-y-0.5">
                         <span className="text-[9px] text-accent font-bold uppercase tracking-widest block font-mono">
                           Secure Smart Contract Escrow Release
                         </span>
                         <h3 className="text-base font-black text-brand-text tracking-tight">
                           Withdraw Assets
                         </h3>
                       </div>

                       {/* WALLET & NETWORK INDICATOR BADGE */}
                       <div className="bg-brand-bg/80 border border-brand-border/60 rounded-xl p-2 flex items-center justify-between text-[10px] font-mono">
                         <div className="flex items-center gap-1.5">
                           <span className={`w-2 h-2 rounded-full ${walletConnected && walletAddress ? "bg-success animate-pulse" : "bg-warning"}`} />
                           <span className="text-brand-text font-bold">
                             {walletConnected && walletAddress ? `Connected: ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` : "⚠️ Wallet Not Connected"}
                           </span>
                         </div>
                         <div
                           className="text-[9px] px-2 py-0.5 rounded bg-success/10 text-success font-bold border border-success/40 flex items-center gap-1"
                         >
                           <span>Arbitrum (42161)</span>
                           <RefreshCw className="w-2.5 h-2.5" />
                         </div>
                       </div>

                       {txErrorMessage && (
                         <div className="bg-brand-loss/10 border border-brand-loss/30 text-brand-loss text-[10px] p-2 rounded-lg flex gap-1.5 items-center font-mono">
                           <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                           <span className="leading-tight">{txErrorMessage}</span>
                         </div>
                       )}

                       {/* 1. LOCKED NETWORK DISPLAY */}
                       <div className="space-y-1">
                         <label className="text-[9px] text-brand-muted font-bold uppercase tracking-wider block">
                           Network
                         </label>
                         <div className="py-1.5 px-3 rounded-lg text-[10px] font-bold border font-mono bg-success/10 border-success text-brand-text flex items-center justify-between">
                           <div className="flex items-center gap-1.5">
                             <Network className="w-3.5 h-3.5 text-success" />
                             <span>Arbitrum One</span>
                           </div>
                           <span className="text-[9px] text-success font-mono font-bold">Chain ID: 42161</span>
                         </div>
                       </div>

                       {/* 2. SELECT TOKEN */}
                       <div className="space-y-1">
                         <label className="text-[9px] text-brand-muted font-bold uppercase tracking-wider block">
                           Asset Token
                         </label>
                         {tokensForSelectedNetwork.length === 0 ? (
                           <div className="flex gap-1.5 animate-pulse">
                             <div className="h-6 flex-1 bg-brand-border/20 rounded-lg" />
                             <div className="h-6 flex-1 bg-brand-border/20 rounded-lg" />
                           </div>
                         ) : (
                           <div className="flex gap-1.5">
                             {tokensForSelectedNetwork.map((t) => (
                               <button
                                 key={t.symbol}
                                 type="button"
                                 onClick={() => {
                                   setSelectedToken(t);
                                   setTxErrorMessage("");
                                 }}
                                 className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold border transition-all flex items-center justify-between cursor-pointer ${selectedToken?.symbol === t.symbol ? "bg-brand-bg border-success text-brand-text" : "bg-brand-bg border-brand-border/40 text-brand-muted hover:border-brand-text"}`}
                               >
                                 <span>{t.symbol}</span>
                               </button>
                             ))}
                           </div>
                         )}
                       </div>

                       {/* 3. DESTINATION WALLET ADDRESS (LOCKED TO CONNECTED WALLET) */}
                       <div className="space-y-1">
                         <div className="flex justify-between items-center text-[9px] text-brand-muted font-bold uppercase tracking-wider">
                           <label>Destination EVM Address</label>
                           <span className="text-emerald-400 font-bold text-[9px] flex items-center gap-1 font-mono">
                             <Check className="w-3 h-3" />
                             Locked to Connected Wallet
                           </span>
                         </div>
                         <div className="w-full bg-brand-bg/80 border border-brand-border rounded-lg px-2.5 py-1.5 text-xs font-mono text-brand-text flex items-center justify-between select-none">
                           <span className="font-bold truncate">{walletAddress || "No wallet connected"}</span>
                           <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/30 shrink-0 ml-2">Connected</span>
                         </div>
                       </div>

                       {/* 4. AMOUNT & AVAILABLE BALANCE */}
                       <div className="space-y-1">
                         <div className="flex justify-between items-center text-[9px] text-brand-muted font-bold uppercase tracking-wider">
                           <label>Amount</label>
                           <span className="font-mono text-brand-sub">
                             Available: {tradingStateReady ? `${formatAmount(withdrawableUsd)} USDC` : "--"}
                           </span>
                         </div>
                         <div className="relative">
                           <input
                             type="number"
                             step="any"
                             value={amount}
                             onChange={(e) => {
                               setAmount(e.target.value);
                               setTxErrorMessage("");
                             }}
                             placeholder="0.00"
                             className="w-full bg-brand-bg border border-brand-border rounded-lg px-2.5 py-1.5 text-xs font-mono text-brand-text focus:outline-none focus:border-success pr-12"
                             required
                           />
                           <span className="absolute right-2.5 top-1.5 text-[10px] font-mono font-bold text-brand-muted">{selectedToken?.symbol}</span>
                         </div>
                         {/* Percentage presets */}
                         <div className="flex gap-1">
                           {[25, 50, 75, 100].map((pct) => (
                             <button
                               key={pct}
                               type="button"
                               onClick={() => {
                                 if (!tradingStateReady) return;
                                 if (pct === 100) {
                                   setAmount(String(Math.floor(withdrawableUsd * 100) / 100));
                                 } else {
                                   setAmount(((withdrawableUsd * pct) / 100).toFixed(2));
                                 }
                                 setTxErrorMessage("");
                               }}
                               className="flex-1 py-1 rounded-md text-[9px] font-mono font-bold bg-brand-bg hover:bg-brand-overlay-normal border border-brand-border/60 text-brand-text transition-colors cursor-pointer text-center"
                             >
                               {pct}%
                             </button>
                           ))}
                         </div>
                       </div>

                       {/* 5. ESTIMATED FEES & RECEIVE */}
                       <div className="border border-brand-border/40 bg-brand-bg/40 rounded-xl p-2.5 font-mono text-[10px] space-y-1">
                         <div className="flex justify-between text-brand-muted">
                           <span>Withdrawal Fee:</span>
                           <span className="text-brand-text font-semibold">--</span>
                         </div>
                         <div className="flex justify-between text-brand-text font-bold border-t border-brand-border/10 pt-1">
                           <span>Est. Receive:</span>
                           <span className="text-success font-bold">
                             {amount && parseFloat(amount) > 0 ? `${parseFloat(amount).toFixed(2)}` : "--"} {selectedToken?.symbol || "USDC"}
                           </span>
                         </div>
                       </div>

                       {/* SUBMIT */}
                       <button
                         type="submit"
                         disabled={
                           isWithdrawing ||
                           !tradingStateReady ||
                           !amount ||
                           Number(amount) <= 0 ||
                           Number(amount) > withdrawableUsd + 0.01
                         }
                         className="w-full py-2.5 bg-success hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-brand-bg font-black text-xs uppercase tracking-wider rounded-lg transition-all shadow-md active:scale-98 cursor-pointer text-center flex items-center justify-center gap-1.5"
                       >
                         {isWithdrawing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                         <span>{isWithdrawing ? "Submitting..." : "Confirm Escrow Release"}</span>
                       </button>

                     </form>
                   )}

                  {/* --- COMPACT TRANSFER SCREEN --- */}
                  {activeModal === "TRANSFER" && (
                    <form onSubmit={handleTransferSubmit} className="space-y-3.5" id="hl-transfer-form">
                      
                      {/* HEADER */}
                      <div className="space-y-0.5">
                        <span className="text-[9px] text-brand-primary font-bold uppercase tracking-widest block font-mono">
                          Instant Internal Clearing House Transfer
                        </span>
                        <h3 className="text-base font-black text-brand-text tracking-tight">
                          Transfer Assets
                        </h3>
                      </div>

                      {txErrorMessage && (
                        <div className="bg-brand-loss/10 border border-brand-loss/30 text-brand-loss text-[10px] p-2 rounded-lg flex gap-1.5 items-center font-mono">
                          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="leading-tight">{txErrorMessage}</span>
                        </div>
                      )}

                      {/* Transfer direction toggle */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-brand-muted font-bold uppercase tracking-wider block">
                          Transfer Direction
                        </label>
                        <div className="grid grid-cols-2 gap-1 bg-brand-bg p-0.5 rounded-lg border border-brand-border">
                          <button
                            type="button"
                            onClick={() => {
                              setTransferDirection("spot_to_perp");
                              setAmount("");
                              setTxErrorMessage("");
                            }}
                            className={`py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${transferDirection === "spot_to_perp" ? "bg-brand-overlay-normal text-brand-primary" : "text-brand-muted hover:text-brand-text"}`}
                          >
                            Spot → Perpetual
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTransferDirection("perp_to_spot");
                              setAmount("");
                              setTxErrorMessage("");
                            }}
                            className={`py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${transferDirection === "perp_to_spot" ? "bg-brand-overlay-normal text-brand-primary" : "text-brand-muted hover:text-brand-text"}`}
                          >
                            Perpetual → Spot
                          </button>
                        </div>
                      </div>

                      {/* SOURCE/DESTINATION INFO */}
                      <div className="bg-brand-bg/40 border border-brand-border/40 p-2.5 rounded-lg flex items-center justify-between text-[10px] font-mono">
                        <div>
                          <span className="text-[8px] text-brand-muted block uppercase font-bold leading-none mb-1">Source Available</span>
                          <span className="text-brand-text font-bold">
                            {transferDirection === "spot_to_perp"
                              ? (spotBalancesHydrated ? `${formatAmount(spotAvailableUsdc)} USDC` : "--")
                              : (tradingStateReady ? `${formatAmount(mainPerpTransferAvailableUsd)} USDC` : "--")}
                          </span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-brand-muted shrink-0" />
                        <div className="text-right">
                          <span className="text-[8px] text-brand-muted block uppercase font-bold leading-none mb-1">Dest Balance</span>
                          <span className="text-brand-text font-bold">
                            {transferDirection === "spot_to_perp" ? formatAmount(perpCashBalance) : formatAmount(spotUSDC)} USDC
                          </span>
                        </div>
                      </div>

                      {/* AMOUNT INPUT */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-brand-muted font-bold uppercase tracking-wider block">
                          Transfer Amount (USDC)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="any"
                            value={amount}
                            onChange={(e) => {
                              setAmount(e.target.value);
                              setTxErrorMessage("");
                            }}
                            placeholder="0.00"
                            className="w-full bg-brand-bg border border-brand-border rounded-lg px-2.5 py-1.5 text-xs font-mono text-brand-text focus:outline-none focus:border-brand-primary pr-12"
                            autoFocus
                            required
                          />
                          <span className="absolute right-2.5 top-1.5 text-[10px] font-mono font-bold text-brand-muted">USDC</span>
                        </div>
                      </div>

                      {/* PRESET PERCENTAGES */}
                      <div className="flex gap-1">
                        {[25, 50, 75, 100].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => {
                              const isHydrated = transferDirection === "spot_to_perp" ? spotBalancesHydrated : tradingStateReady;
                              if (!isHydrated) return;
                              const sourceMax = transferDirection === "spot_to_perp" ? spotAvailableUsdc : mainPerpTransferAvailableUsd;
                              if (pct === 100) {
                                setAmount(Math.max(0, sourceMax - 0.01).toFixed(2));
                              } else {
                                setAmount(((sourceMax * pct) / 100).toFixed(2));
                              }
                              setTxErrorMessage("");
                            }}
                            className="flex-1 py-1 rounded-md text-[9px] font-mono font-bold bg-brand-bg hover:bg-brand-overlay-normal border border-brand-border/60 text-brand-text transition-colors cursor-pointer text-center"
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>

                      <button
                        type="submit"
                        disabled={
                          isTransferring ||
                          !(transferDirection === "spot_to_perp" ? spotBalancesHydrated : tradingStateReady) ||
                          !amount ||
                          Number(amount) < 1 ||
                          Number(amount) > (transferDirection === "spot_to_perp" ? spotAvailableUsdc : mainPerpTransferAvailableUsd) + 1e-9
                        }
                        className="w-full py-2.5 bg-brand-overlay-active hover:bg-brand-overlay-active border border-brand-primary/50 hover:border-brand-primary text-brand-primary font-black text-xs uppercase tracking-wider rounded-lg transition-all shadow-md active:scale-98 cursor-pointer text-center flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isTransferring && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{isTransferring ? "Transferring..." : "Transfer Instantly"}</span>
                      </button>
                    </form>
                  )}

              </div> {/* Close scrollable inner container */}
            </motion.div>
          </div>
        )}
      </AnimatePresence>



    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  ActiveTab, 
  TokenMetadata, 
  Position, 
  OpenOrder, 
  TradeHistoryItem, 
  NotificationItem, 
  LeaderboardTrader,
  UserProfile,
  UserSettings,
  PriceAlert,
  AdminActivityLog,
  AdminErrorLog,
  SystemAnnouncement
} from "./types";
import { web3Manager } from "./lib/web3";
import { hyperliquidService } from "./lib/hyperliquid";
import { tradingEngine } from "./lib/tradingEngine";
import { PortfolioManager } from "./lib/exchange/PortfolioManager";
import { MarketRegistryService } from "./lib/exchange/MarketRegistry";
import { MarketDataManager } from "./lib/exchange/MarketDataManager";
import { builderService } from "./lib/backend/BuilderService";
import { hyperliquidExchangeClient } from "./lib/exchange/HyperliquidExchangeClient";

// Import custom components
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import LeftSidebar from "./components/layout/LeftSidebar";
import GeneralDashboard from "./components/dashboard/GeneralDashboard";
import BuilderFeePopup from "./components/trading/BuilderFeePopup";
import TVChart from "./components/trading/TVChart";
import OrderBook from "./components/trading/OrderBook";
import OrderForm, { OrderOptions } from "./components/trading/OrderForm";
import RedesignedTerminal from "./components/trading/RedesignedTerminal";
import RecentTrades from "./components/trading/RecentTrades";
import PositionTable from "./components/trading/PositionTable";
import PortfolioPanel from "./components/dashboard/PortfolioPanel";
import MarketsPanel from "./components/dashboard/MarketsPanel";
import SupportPanel from "./components/dashboard/SupportPanel";
import LegalPanel from "./components/dashboard/LegalPanel";
import IntroductionPanel from "./components/dashboard/IntroductionPanel";
import LandingPage from "./components/dashboard/LandingPage";
import AdminDashboard from "./components/dashboard/AdminDashboard";
import ProfilePanel from "./components/dashboard/ProfilePanel";
import RewardsPanel from "./components/dashboard/RewardsPanel";
import AnalyticsPanel from "./components/dashboard/AnalyticsPanel";
import DeveloperCenter from "./components/dashboard/DeveloperCenter";
import BuilderPanel from "./components/dashboard/BuilderPanel";
import TradingPreferencesModal, { applyPreferencesToDOM } from "./components/trading/TradingPreferencesModal";
import PointsModal from "./components/common/PointsModal";
import { WalletConnectModal } from "./components/common/WalletConnectModal";

// Import beautiful premium icons
import { useTrustShield } from "./lib/TrustShieldManager";
import { TrustShieldPopup } from "./components/common/TrustShieldPopup";
import { 
  TrendingUp, 
  ArrowRight, 
  ShieldCheck, 
  Coins, 
  Layers, 
  Activity, 
  Users, 
  Sparkles, 
  Settings, 
  X, 
  AlertCircle,
  ExternalLink,
  HelpCircle,
  Terminal,
  ChevronRight,
  Zap,
  DollarSign,
  Wallet,
  User,
  Percent,
  Compass,
  Briefcase,
  UserPlus,
  Cpu,
  LogOut
} from "lucide-react";

interface ConnectionRequiredProps {
  tabName: string;
  onConnect: () => void;
}

function MarketRegistryLoadingGuard({ 
  status, 
  error, 
  onRetry 
}: { 
  status: "loading" | "error"; 
  error: string | null; 
  onRetry: () => void; 
}) {
  if (status === "error") {
    return (
      <div className="flex flex-col items-center justify-center py-24 px-4 text-center max-w-md mx-auto" id="market-registry-error-guard">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-5 text-rose-400">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-base font-black text-brand-text uppercase tracking-wider mb-2">Market Registry Unavailable</h2>
        <p className="text-xs text-gray-400 leading-relaxed mb-6">
          {error || "Unable to establish connection to Hyperliquid node metadata. Trading engine and live feeds are safely locked."}
        </p>
        <button
          onClick={onRetry}
          className="px-5 py-2.5 bg-brand-surface hover:bg-brand-overlay-subtle border border-brand-border text-brand-text font-bold text-[10px] uppercase tracking-wider rounded-xl shadow-md cursor-pointer active:scale-98 transition-all flex items-center gap-2"
        >
          <Activity className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-28 px-4 text-center max-w-sm mx-auto" id="market-registry-loading-guard">
      <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-5 text-indigo-400 relative">
        <Activity className="w-7 h-7 animate-pulse" />
        <span className="absolute top-1 right-1 flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500"></span>
        </span>
      </div>
      <h2 className="text-sm font-black text-brand-text uppercase tracking-wider mb-1.5">Loading Live Market Registry...</h2>
      <p className="text-[11px] text-gray-500 font-mono tracking-tight">
        Connecting to Hyperliquid validator network & synchronizing market universes
      </p>
    </div>
  );
}

function ConnectionRequired({ tabName, onConnect }: ConnectionRequiredProps) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center max-w-sm mx-auto" id="connection-required-guard">
      <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-5">
        <Wallet className="w-6 h-6 text-indigo-400" />
      </div>
      <h2 className="text-base font-black text-brand-text uppercase tracking-wider mb-2">Node Access Restricted</h2>
      <p className="text-xs text-gray-500 leading-relaxed mb-6">
        The <strong>{tabName}</strong> ledger requires an authenticated connection with Anonymous Liquid validators. Connect your wallet to proceed.
      </p>
      <button
        onClick={onConnect}
        className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-brand-text font-bold text-[10px] uppercase tracking-wider rounded-xl shadow-md cursor-pointer active:scale-98 transition-all"
      >
        Connect Secure Wallet
      </button>
    </div>
  );
}

function PrivateModeBlockedMessage() {
  return (
    <div className="flex flex-col items-center justify-center p-8 bg-brand-surface/40 border border-brand-border/60 rounded-2xl max-w-md mx-auto text-center my-12 space-y-3">
      <div className="p-3 bg-accent/10 border border-accent/20 rounded-full text-accent">
        <ShieldCheck className="w-8 h-8 animate-pulse" />
      </div>
      <h3 className="font-display font-black text-brand-text text-sm uppercase tracking-wider">
        This section is hidden in Private Mode
      </h3>
      <p className="text-[10px] text-gray-400 leading-normal font-sans">
        To access this feature, please switch back to Standard Mode under the Trust Shield settings.
      </p>
    </div>
  );
}

export default function App() {
  // Global States
  const { mode, popupSeen } = useTrustShield();
  const [showTrustShieldPopup, setShowTrustShieldPopup] = useState(false);
  const orderSubmissionInFlightRef =
    useRef(false);
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState("");
  const [walletType, setWalletType] = useState<"MetaMask" | "Rabby" | "Coinbase" | "WalletConnect" | "Injected" | "ReadOnly" | "Phantom" | null>(null);

  const [chainId, setChainId] = useState(42161);
  const [balanceUSDC, setBalanceUSDC] = useState(0.00); // Real balance from wallet/account

  const [builderFeeApproved, setBuilderFeeApproved] = useState<boolean>(false);

  const verifyOnChainBuilderApproval = async (
    targetAddress?: string
  ): Promise<boolean | null> => {
    try {
      if (typeof window === "undefined") return false;
      const rawAddr = targetAddress || walletAddress || "";
      const addrKey = rawAddr.trim().toLowerCase();
      if (!addrKey || !/^0x[a-fA-F0-9]{40}$/.test(addrKey)) return false;

      const builder = builderService.getBuilderPayload();
      if (!builder || !builder.b || typeof builder.f !== "number") {
        return false;
      }

      const infoClient = hyperliquidExchangeClient.getInfoClient();
      const approvedFee = await infoClient.maxBuilderFee({
        user: addrKey as `0x${string}`,
        builder: builder.b.toLowerCase() as `0x${string}`,
      });

      if (typeof approvedFee === "number" && approvedFee >= builder.f) {
        localStorage.setItem(`aether_eip712_approved_${addrKey}`, "true");
        localStorage.setItem(`aether_eip712_approved_timestamp_${addrKey}`, Date.now().toString());
        return true;
      } else {
        localStorage.removeItem(`aether_eip712_approved_${addrKey}`);
        localStorage.removeItem(`aether_eip712_approved_timestamp_${addrKey}`);
        return false;
      }
    } catch (err) {
      console.warn("On-chain builder fee verification failed:", err);
      return null;
    }
  };

  const checkEip712ApprovalValid = (targetAddress?: string): boolean => {
    if (typeof window === "undefined") return false;
    const addrKey = (targetAddress || walletAddress || "").toLowerCase();
    if (!addrKey) return false;

    const isApproved = localStorage.getItem(`aether_eip712_approved_${addrKey}`) === "true";
    const timestampStr = localStorage.getItem(`aether_eip712_approved_timestamp_${addrKey}`);
    if (!isApproved) return false;

    if (timestampStr) {
      const timestamp = parseInt(timestampStr, 10);
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      if (isNaN(timestamp) || Date.now() - timestamp > THIRTY_DAYS_MS) {
        localStorage.removeItem(`aether_eip712_approved_${addrKey}`);
        localStorage.removeItem(`aether_eip712_approved_timestamp_${addrKey}`);
        return false;
      }
    } else {
      localStorage.setItem(`aether_eip712_approved_timestamp_${addrKey}`, Date.now().toString());
    }

    return true;
  };
  const [showBuilderFeePopup, setShowBuilderFeePopup] = useState(false);
  const [builderFeeDeclined, setBuilderFeeDeclined] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState("BTC");
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("anon_active_tab");
      const isLargeScreen = window.innerWidth >= 640;
      if (saved && saved !== ActiveTab.Landing && Object.values(ActiveTab).includes(saved as ActiveTab)) {
        if (isLargeScreen && saved === ActiveTab.Markets) {
          return ActiveTab.Perp;
        }
        return saved as ActiveTab;
      }
    }
    return ActiveTab.Perp;
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("anon_active_tab", activeTab);
    }
  }, [activeTab]);

  // Handle URL direct routing checks for trade-history, leaderboard, analytics, referral, order-history, funding-history, twap-history
  useEffect(() => {
    const checkUrl = () => {
      if (typeof window === "undefined") return;
      const path = window.location.pathname.toLowerCase().replace("/", "");
      const hash = window.location.hash.toLowerCase().replace("#", "");
      const search = window.location.search.toLowerCase();
      
      const target = path || hash || (search.includes("tab=") ? search.split("tab=")[1] : "");
      
      if (target.includes("trade-history") || target.includes("trade_history")) {
        setActiveTab(ActiveTab.TradeHistory);
      } else if (target.includes("leaderboard")) {
        setActiveTab(ActiveTab.Leaderboard);
      } else if (target.includes("analytics")) {
        setActiveTab(ActiveTab.Analytics);
      } else if (target.includes("referral")) {
        setActiveTab(ActiveTab.Referral);
      } else if (target.includes("order-history") || target.includes("order_history")) {
        setActiveTab(ActiveTab.Orders);
      } else if (target.includes("funding-history") || target.includes("funding_history") || target.includes("twap-history") || target.includes("twap_history")) {
        // Since funding history, twap history are in portfolios/vaults/etc., we can set ActiveTab to Portfolio or leave it
      }
    };
    checkUrl();
    window.addEventListener("popstate", checkUrl);
    window.addEventListener("hashchange", checkUrl);
    return () => {
      window.removeEventListener("popstate", checkUrl);
      window.removeEventListener("hashchange", checkUrl);
    };
  }, []);
  const [selectedSubLegalTab, setSelectedSubLegalTab] = useState("terms");
  const [selectedPricePreset, setSelectedPricePreset] = useState<number | undefined>(undefined);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [customAddressInput, setCustomAddressInput] = useState("");
  const [walletModalError, setWalletModalError] = useState<string | null>(null);
  const [wcProjectId, setWcProjectId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("walletconnect_project_id") || (import.meta as any).env?.VITE_WALLETCONNECT_PROJECT_ID || "da6cf464ee664b177f4d22d3a69cb1d1").trim();
    }
    return "da6cf464ee664b177f4d22d3a69cb1d1";
  });

  // Consent/Remember wallet preference state
  const [rememberWallet, setRememberWallet] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("remember_wallet_connection");
      if (saved === null) {
        return true; // Default to true so user connection is remembered by default
      }
      return saved === "true";
    }
    return true;
  });

  // Sync rememberWallet state to localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("remember_wallet_connection", rememberWallet ? "true" : "false");
    }
  }, [rememberWallet]);

  // User Profile, Settings, Alerts, & Searches State (Phase 3 requirements)
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    let savedNick = "Pro Trader #888";
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("user_profile_nickname");
      if (stored) savedNick = stored;
    }
    return {
      displayName: savedNick,
      email: "trader@anonliquid.exchange",
      avatarId: 1,
      antiPhishingCode: "",
      tier: "Standard",
    };
  });

  const [userSettings, setUserSettings] = useState<UserSettings>(() => {
    let savedTheme: "dark" | "light" = "dark";
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("anon_theme");
      if (stored === "dark" || stored === "light") {
        savedTheme = stored;
      }
    }
    return {
      theme: savedTheme,
      language: "EN",
      pushEnabled: true,
      emailEnabled: true,
      soundEnabled: true,
      orderFills: true,
      priceAlerts: true,
    };
  });

  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([
    { id: "al-1", symbol: "BTC", targetPrice: 95000.00, type: "ABOVE", isActive: true, timestamp: "2026-07-04" },
    { id: "al-2", symbol: "ETH", targetPrice: 3200.00, type: "BELOW", isActive: true, timestamp: "2026-07-04" },
  ]);

  const [watchlist, setWatchlist] = useState<string[]>(["BTC", "ETH", "SOL"]);
  const [recentSearches, setRecentSearches] = useState<string[]>(["BTC", "ETH", "SOL", "PURR"]);

  // Admin System logs & announcements state (Phase 3 requirements)
  const [adminActivityLogs, setAdminActivityLogs] = useState<AdminActivityLog[]>([]);

  const [adminErrorLogs, setAdminErrorLogs] = useState<AdminErrorLog[]>([]);

  const [announcements, setAnnouncements] = useState<SystemAnnouncement[]>([]);

  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // Settings State
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showPointsModal, setShowPointsModal] = useState(false);
  const [slippageTolerance, setSlippageTolerance] = useState(0.5);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  // System Notifications
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);

  // Token Market Stats - Loaded dynamically from Central Market Registry
  const [tokens, setTokens] = useState<TokenMetadata[]>([]);
  const [registryStatus, setRegistryStatus] = useState<"loading" | "ready" | "error">(
    () => (MarketRegistryService.isReady() ? "ready" : "loading")
  );
  const [registryError, setRegistryError] = useState<string | null>(null);

  // Current selected active token metadata derived strictly from live tokens array or live MarketRegistry
  const currentToken: TokenMetadata | null = React.useMemo(() => {
    if (registryStatus !== "ready") return null;

    const fromList = tokens.find((t) => t.symbol === selectedSymbol) || tokens[0];
    if (fromList) return fromList;

    const m = MarketRegistryService.getMarket(selectedSymbol);
    if (m && m.priority !== 999 && m.enabled !== false) {
      return {
        symbol: m.symbol,
        name: m.displayName || (m.marketType === "SPOT" ? m.baseAsset : `${m.symbol}-USDC`),
        price: MarketDataManager.getPrice(m.symbol) || 0,
        change24h: 0,
        volume24h: 0,
        high24h: 0,
        low24h: 0,
        maxLeverage: m.maxLeverage || 50,
        category: m.marketType === "SPOT" ? "spot" : "perps",
        subcategory: "all",
      };
    }
    return null;
  }, [tokens, selectedSymbol, registryStatus]);

  // User Positions and Open Orders State
  const [positions, setPositions] = useState<Position[]>([]);
  const [openOrders, setOpenOrders] = useState<OpenOrder[]>([]);
  const [tradeHistory, setTradeHistory] = useState<TradeHistoryItem[]>([]);
  const [orderHistory, setOrderHistory] = useState<OpenOrder[]>([]);
  const [tokenBalances, setTokenBalances] = useState<Record<string, number>>({
    USDC: 0,
  });

  // Top Leaderboard Traders Seed data
  const leaderboardTraders: LeaderboardTrader[] = [];

  // Function to initialize or reload market registry safely
  const handleReloadMarkets = async () => {
    try {
      setRegistryStatus("loading");
      setRegistryError(null);
      await MarketRegistryService.initialize();
      setRegistryStatus("ready");
      const list = await hyperliquidService.fetchMarkets();
      if (list && list.length > 0) {
        setTokens(list);
      }
    } catch (err: any) {
      console.error("Failed to initialize Market Registry in App:", err);
      setRegistryStatus("error");
      setRegistryError(err?.message || "Failed to initialize market registry from Hyperliquid");
    }
  };

  // Load official Hyperliquid markets on mount & subscribe to WebSockets
  useEffect(() => {
    let mounted = true;

    const loadMarkets = async () => {
      try {
        setRegistryStatus("loading");
        setRegistryError(null);
        await MarketRegistryService.initialize();
        if (!mounted) return;
        setRegistryStatus("ready");
        const list = await hyperliquidService.fetchMarkets();
        if (mounted && list && list.length > 0) {
          setTokens(list);
        }
      } catch (err: any) {
        console.error("Failed to initialize Market Registry in App:", err);
        if (mounted) {
          setRegistryStatus("error");
          setRegistryError(err?.message || "Failed to initialize market registry from Hyperliquid");
        }
      }
    };

    loadMarkets();

    // Subscribe to continuous live price feed via WebSocket
    const unsubscribeTokens = hyperliquidService.subscribeToTokens((updatedList) => {
      if (mounted) setTokens(updatedList);
    });

    // Subscribe to Web3 session states
    const unsubscribeWeb3 = web3Manager.subscribe(async (state) => {
      setWalletConnected(state.connected);
      setWalletAddress(state.address);
      setWalletType(state.walletType);
      setChainId(state.chainId);

      if (state.connected && state.address && state.walletType !== 'ReadOnly') {
        const targetAddr = state.address;
        const result = await verifyOnChainBuilderApproval(targetAddr);
        
        // Guard against race conditions / stale wallet address change during async check
        const currentAccount = web3Manager.getConnectedAccount();
        if (
          !currentAccount ||
          !currentAccount.isConnected ||
          !currentAccount.address ||
          currentAccount.address.toLowerCase() !== targetAddr.toLowerCase()
        ) {
          return;
        }

        if (result === true) {
          setBuilderFeeApproved(true);
          setShowBuilderFeePopup(false);
        } else if (result === false) {
          setBuilderFeeApproved(false);
          setShowBuilderFeePopup(true);
        } else {
          // Verification failed / API error - fail closed, do not mark approved
          setBuilderFeeApproved(false);
          setShowBuilderFeePopup(false);
        }
      } else {
        setShowBuilderFeePopup(false);
      }
    });

    return () => {
      unsubscribeWeb3();
      if (typeof unsubscribeTokens === "function") unsubscribeTokens();
    };
  }, []);

  // Redirect away from Markets on desktop/laptop/tablet (including when toggling Desktop Site on mobile), or away from Profile in Anonymous mode
  useEffect(() => {
    const checkAndRedirect = () => {
      const isLargeScreen = typeof window !== "undefined" && window.innerWidth >= 640;
      if (isLargeScreen && activeTab === ActiveTab.Markets) {
        setActiveTab(ActiveTab.Perp);
      }
      if (mode === "ANONYMOUS" && activeTab === ActiveTab.Profile) {
        setActiveTab(ActiveTab.Perp);
      }
    };

    checkAndRedirect();

    if (typeof window !== "undefined") {
      window.addEventListener("resize", checkAndRedirect);
      const mediaQuery = window.matchMedia("(min-width: 640px)");
      const handleMediaChange = (e: MediaQueryListEvent) => {
        if (e.matches && activeTab === ActiveTab.Markets) {
          setActiveTab(ActiveTab.Perp);
        }
      };

      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener("change", handleMediaChange);
      }

      return () => {
        window.removeEventListener("resize", checkAndRedirect);
        if (mediaQuery.removeEventListener) {
          mediaQuery.removeEventListener("change", handleMediaChange);
        }
      };
    }
  }, [mode, activeTab]);

  // Load saved visual preferences on startup
  useEffect(() => {
    const savedTheme = localStorage.getItem("pref_theme_id") || "cosmic-slate";
    const savedSizeStr = localStorage.getItem("pref_font_size_percent");
    let savedSizeNum = 100;
    if (savedSizeStr) {
      savedSizeNum = parseInt(savedSizeStr);
    } else {
      // Backward compatibility mapping for old string layout options
      const oldSize = localStorage.getItem("pref_font_size");
      if (oldSize === "small") savedSizeNum = 85;
      else if (oldSize === "large") savedSizeNum = 115;
      else if (oldSize === "xlarge") savedSizeNum = 130;
    }
    const savedHeadersFont = localStorage.getItem("pref_headers_font") || "Inter";
    const savedNumbersFont = localStorage.getItem("pref_numbers_font") || "JetBrains Mono";
    const savedSlippage = localStorage.getItem("pref_slippage");
    if (savedSlippage) {
      setSlippageTolerance(parseFloat(savedSlippage));
    }

    // Set the state theme initially to match the stored theme
    const stateTheme = savedTheme === "light" ? "light" : "dark";
    setUserSettings(prev => ({ ...prev, theme: stateTheme }));

    applyPreferencesToDOM(savedTheme, savedSizeNum, savedHeadersFont, savedNumbersFont);
  }, []);

  // Sync theme changes with the DOM and localStorage
  useEffect(() => {
    const isLight = userSettings.theme === "light";
    const targetThemeId = isLight ? "light" : (localStorage.getItem("pref_theme_id") !== "light" ? localStorage.getItem("pref_theme_id") || "cosmic-slate" : "cosmic-slate");

    // Save actual values to localStorage
    localStorage.setItem("anon_theme", userSettings.theme);
    localStorage.setItem("pref_theme_id", targetThemeId);

    // Get current font sizes and custom fonts
    const savedSizeStr = localStorage.getItem("pref_font_size_percent");
    let savedSizeNum = 100;
    if (savedSizeStr) {
      savedSizeNum = parseInt(savedSizeStr);
    } else {
      const oldSize = localStorage.getItem("pref_font_size");
      if (oldSize === "small") savedSizeNum = 85;
      else if (oldSize === "large") savedSizeNum = 115;
      else if (oldSize === "xlarge") savedSizeNum = 130;
    }

    const savedHeadersFont = localStorage.getItem("pref_headers_font") || "Inter";
    const savedNumbersFont = localStorage.getItem("pref_numbers_font") || "JetBrains Mono";

    applyPreferencesToDOM(targetThemeId, savedSizeNum, savedHeadersFont, savedNumbersFont);
  }, [userSettings.theme]);

  // Listen for custom notifications from modular components (e.g., ClosePositionModal)
  useEffect(() => {
    const handleCustomNotification = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        const { title, description, type } = customEvent.detail;
        addNotification(title, description, type || "info");
      }
    };
    window.addEventListener("trading-notification", handleCustomNotification);
    return () => {
      window.removeEventListener("trading-notification", handleCustomNotification);
    };
  }, []);

  // Real On-Chain Wallet Balance Fetching (ETH & USDC)
  const [nativeEthBalance, setNativeEthBalance] = useState<string>("0.0000");
  const [realWalletUsdc, setRealWalletUsdc] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    if (!walletConnected || !walletAddress) {
      setNativeEthBalance("0.0000");
      setRealWalletUsdc(0);
      return;
    }

    const loadRealBalances = async () => {
      try {
        const balances = await web3Manager.fetchWalletBalances(walletAddress);
        if (isMounted) {
          setNativeEthBalance(balances.nativeEth);
          setRealWalletUsdc(balances.usdc);
        }
        await hyperliquidService.syncRealTimeHyperliquidState(walletAddress);
      } catch (err) {
        console.warn("Error fetching real wallet balances:", err);
      }
    };

    loadRealBalances();
    const interval = setInterval(loadRealBalances, 4000); // Poll every 4s for blockchain balance ticks

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [walletConnected, walletAddress, chainId]);

  // Sync Simulation Trading Engine state when wallet is connected
  useEffect(() => {
    if (!walletConnected || !walletAddress) {
      setBalanceUSDC(0);
      setPositions([]);
      setOpenOrders([]);
      setTradeHistory([]);
      setOrderHistory([]);
      return;
    }

    tradingEngine.clearAccountState();
    const unsubscribe = tradingEngine.subscribe((engineState) => {
      setBalanceUSDC(engineState.balanceUSDC);
      setPositions(engineState.positions);
      setOpenOrders(engineState.openOrders);
      setTradeHistory(engineState.tradeHistory);
      if (engineState.orderHistory) {
        setOrderHistory(engineState.orderHistory);
      }
      if (engineState.tokenBalances) {
        setTokenBalances(engineState.tokenBalances);
      }
    });

    return () => unsubscribe();
  }, [walletConnected, walletAddress]);

  // Sync position Unrealized PnL, monitor STOP orders, and trigger TP/SL limits based on live price ticks
  useEffect(() => {
    if (walletConnected && walletAddress && tokens.length > 0) {
      tradingEngine.updateLivePrices(tokens, addNotification);
    }
  }, [tokens, walletConnected, walletAddress]);

  // Wallet Connection Actions via web3Manager
  const handleConnectWallet = async (type: "MetaMask" | "Rabby" | "Coinbase" | "WalletConnect" | "Injected" | "ReadOnly", simulate: boolean = false, customAddress?: string) => {
    try {
      const state = await web3Manager.connect(type, false, customAddress);
      
      if (type !== "ReadOnly" && state.address) {
        const targetAddr = state.address;
        const result = await verifyOnChainBuilderApproval(targetAddr);
        const currentAccount = web3Manager.getConnectedAccount();
        if (
          currentAccount &&
          currentAccount.isConnected &&
          currentAccount.address &&
          currentAccount.address.toLowerCase() === targetAddr.toLowerCase()
        ) {
          if (result === true) {
            setBuilderFeeApproved(true);
            setShowBuilderFeePopup(false);
          } else if (result === false) {
            setBuilderFeeApproved(false);
            setShowBuilderFeePopup(true); // Mandatory EIP-712 signature modal pops up on initial wallet connection
          } else {
            // Verification failed
            setBuilderFeeApproved(false);
            setShowBuilderFeePopup(false);
            addNotification(
              "Builder Fee Verification Warning",
              "Unable to verify on-chain builder fee authorization. Trading remains protected and locked until verified.",
              "warning"
            );
          }
        }
      }
      setBuilderFeeDeclined(false);
      
      // Reset and enforce local funds lock on new wallet connection
      localStorage.removeItem("privacy_unlocked");
      sessionStorage.removeItem("funds_unlocked");

      // Auto-set session expiry based on saved or default duration
      const savedDurationStr = localStorage.getItem("trading_session_duration") || "8";
      const durationHours = parseInt(savedDurationStr);
      const expiryTime = Date.now() + durationHours * 60 * 60 * 1000;
      localStorage.setItem("trading_session_expiry", expiryTime.toString());

      addNotification(
        `Wallet Connected`,
        `Successfully linked your ${type} address ${state.address.slice(0, 6)}... to Anonymous Liquid L1 clearing nodes.`,
        "success"
      );
    } catch (e: any) {
      const isCancelled = e?.message?.toLowerCase().includes('cancelled') || e?.message?.toLowerCase().includes('rejected') || e?.message?.toLowerCase().includes('reset');
      if (!isCancelled) {
        addNotification("Wallet Auth Failed", e.message || "Failed to establish decentralized connection.", "error");
      }
      return null;
    }
  };

  const handleDisconnectWallet = () => {
    web3Manager.disconnect();
    setRememberWallet(false);
    setBuilderFeeApproved(false);
    setShowBuilderFeePopup(false);
    setBuilderFeeDeclined(false);
    setPositions([]);
    setOpenOrders([]);
    localStorage.removeItem("privacy_unlocked");
    sessionStorage.removeItem("funds_unlocked");
    localStorage.removeItem("trading_session_expiry");
    addNotification("Wallet Disconnected", "Safe clearance disconnection completed.", "info");
  };

  // Always lock funds upon page load/refresh (requires entering password to access funds again)
  useEffect(() => {
    localStorage.removeItem("privacy_unlocked");
    sessionStorage.removeItem("funds_unlocked");
  }, []);

  // Monitor trading session active duration expiry in the background
  useEffect(() => {
    if (!walletConnected) return;

    const checkSessionExpiry = () => {
      const expiryStr = localStorage.getItem("trading_session_expiry");
      if (expiryStr) {
        const expiry = parseInt(expiryStr);
        if (Date.now() > expiry) {
          handleDisconnectWallet();
          addNotification(
            "Session Expired",
            "Your trading session duration has ended. Wallet automatically disconnected.",
            "info"
          );
        }
      }
    };

    // Run immediate check
    checkSessionExpiry();

    const interval = setInterval(checkSessionExpiry, 5000);
    return () => clearInterval(interval);
  }, [walletConnected]);

  const handleSwitchNetwork = async (newId: number) => {
    const ok = await web3Manager.switchNetwork(newId);
    if (ok) {
      addNotification("Network Switched", `Swapped clearance settlement to Chain ID ${newId}`, "success");
    } else {
      addNotification("Network Error", "Switching gateway request rejected or failed.", "error");
    }
  };

  const handleApproveBuilderFee = () => {
    setBuilderFeeApproved(true);
    setShowBuilderFeePopup(false);
    setBuilderFeeDeclined(false);
    if (typeof window !== "undefined" && walletAddress) {
      const addrKey = walletAddress.toLowerCase();
      localStorage.setItem(`aether_eip712_approved_${addrKey}`, "true");
      localStorage.setItem(`aether_eip712_approved_timestamp_${addrKey}`, Date.now().toString());
    }
    addNotification(
      "Wallet Authorized",
      "EIP-712 security signature verified. High-frequency trading enabled.",
      "success"
    );
  };

  const handleRejectBuilderFee = () => {
    setShowBuilderFeePopup(false);
    setBuilderFeeApproved(false);
    setBuilderFeeDeclined(true);
    // Disconnect wallet because EIP-712 signature verification is mandatory for wallet connection
    web3Manager.disconnect();
    setRememberWallet(false);
    setPositions([]);
    setOpenOrders([]);
    addNotification("Connection Cancelled", "Signature verification declined. Wallet disconnected.", "warning");
  };

  // Helper notification adder
  const addNotification = (title: string, description: string, type: "info" | "success" | "warning" | "error") => {
    const newNotif: NotificationItem = {
      id: Math.random().toString(),
      title,
      description,
      type,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  // Gasless Price Target Alerts Monitor (Phase 3 User requirement)
  useEffect(() => {
    if (!userSettings.priceAlerts || priceAlerts.length === 0) return;

    priceAlerts.forEach((alert) => {
      if (!alert.isActive) return;
      const tok = tokens.find((t) => t.symbol === alert.symbol);
      if (!tok) return;

      const reachedAbove = alert.type === "ABOVE" && tok.price >= alert.targetPrice;
      const reachedBelow = alert.type === "BELOW" && tok.price <= alert.targetPrice;

      if (reachedAbove || reachedBelow) {
        // Trigger alert!
        // 1. Play premium audio pitch
        if (userSettings.soundEnabled) {
          try {
            const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = "sine";
            osc.frequency.setValueAtTime(880, audioCtx.currentTime); // High pitch notification
            gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.4);
          } catch (e) {
            // Audio context blocked
          }
        }

        // 2. Add visual log notification
        addNotification(
          `Price Alert Crossed: ${alert.symbol}`,
          `${alert.symbol} went ${alert.type === "ABOVE" ? "above" : "below"} target of $${alert.targetPrice.toLocaleString()} (Current: $${tok.price.toLocaleString()}).`,
          "warning"
        );

        // 3. Mark alert as triggered/inactive so it doesn't fire continuously
        setPriceAlerts((prev) => prev.map((a) => a.id === alert.id ? { ...a, isActive: false } : a));

        // 4. Log admin activity for auditing
        const newAct: AdminActivityLog = { 
          id: Math.random().toString(), 
          address: walletAddress || "0x89C...45",
          action: "PRICE_ALERT_TRIGGERED", 
          details: `Target crossed for ${alert.symbol} at $${alert.targetPrice}`, 
          status: "SUCCESS",
          timestamp: "Just now" 
        };
        setAdminActivityLogs(prev => [newAct, ...prev]);
      }
    });
  }, [tokens, priceAlerts, userSettings.priceAlerts, userSettings.soundEnabled]);

  // Order Placement logic with builder fee and Web3 signing
  const handlePlaceOrder = async (
    side: "BUY" | "SELL",
    price: number,
    size: number,
    type: "LIMIT" | "MARKET" | "STOP" | "TP_SL",
    options: OrderOptions
  ) => {
    const hasPassword = typeof window !== "undefined" && !!localStorage.getItem("privacyPasswordHash");
    const fundsUnlocked = typeof window !== "undefined" && (localStorage.getItem("privacy_unlocked") === "true" || sessionStorage.getItem("funds_unlocked") === "true");
    const isLockedMode = (mode === "PRIVATE" || mode === "ANONYMOUS") && hasPassword && !fundsUnlocked;

    if (isLockedMode) {
      addNotification(
        "Trade Restricted",
        "Your Funds Portal is locked. Enter your privacy password in the Portfolio tab to unlock and authorize trading.",
        "error"
      );
      return {
        status: "error" as const,
        message: "Your Funds Portal is locked. Enter your privacy password in the Portfolio tab to unlock and authorize trading.",
      };
    }

    if (!walletConnected) {
      addNotification("Order Rejected", "Please connect a Web3 wallet first.", "error");
      return {
        status: "error" as const,
        message: "Please connect a Web3 wallet first.",
      };
    }

    if (!builderFeeApproved) {
      addNotification("Verification Required", "Please approve the EIP-712 security signature in your wallet to enable trading.", "warning");
      setShowBuilderFeePopup(true);
      return {
        status: "error" as const,
        message: "Please approve the EIP-712 security signature in your wallet to enable trading.",
      };
    }

    // Inner order submit routing sequence
    const executeOrderSubmission = async () => {
      addNotification("Sending Order", `Broadcasting ${side} order for ${size} ${selectedSymbol} to clearing network...`, "info");

      try {
        const isSpot = activeTab === ActiveTab.Spot;
        const result = await tradingEngine.placeOrder({
          symbol: selectedSymbol,
          side,
          size,
          price,
          isSpot,
          reduceOnly: !!options.reduceOnly,
          leverage: options.leverage,
          marginMode: options.marginMode,
          stopPrice: options.stopPrice,
          tpPrice: options.tpPrice,
          slPrice: options.slPrice,
          orderType: type,
          timeInForce: options.postOnly
            ? "ALO"
            : options.timeInForce || "GTC"
        });

        if (result && result.status === "success") {
          addNotification(
            "Order Executed Successfully",
            result.message,
            "success"
          );
          return {
            status: "success" as const,
            message:
              result.message ||
              "Order submitted successfully.",
            orderId:
              result.orderId,
          };
        } else {
          addNotification("Order Execution Failed", result?.message || "Exchange rejected the payload", "error");
          return {
            status: "error" as const,
            message:
              result?.message ||
              "Exchange rejected the payload.",
          };
        }
      } catch (err: any) {
        addNotification("Order Error", err.message || "Network request failed to the backend", "error");
        return {
          status: "error" as const,
          message:
            err?.message ||
            "Network request failed to the backend",
        };
      }
    };

    if (walletType === "ReadOnly") {
      addNotification(
        "Order Rejected",
        "Read-only wallets cannot sign or submit Hyperliquid orders.",
        "error"
      );
      return {
        status: "error" as const,
        message: "Read-only wallets cannot sign or submit Hyperliquid orders.",
      };
    }

    if (
      orderSubmissionInFlightRef
        .current
    ) {
      addNotification(
        "Order Pending",
        "Another order submission is already in progress. Please wait for it to finish.",
        "warning"
      );
      return {
        status: "error" as const,
        message: "Another order submission is already in progress. Please wait for it to finish.",
      };
    }

    orderSubmissionInFlightRef
      .current = true;

    try {
      return await executeOrderSubmission();
    } finally {
      orderSubmissionInFlightRef
        .current = false;
    }

  };

  const handleCancelOrder = async (id: string) => {
    addNotification("Cancelling Order", `Requesting cancellation for order #${id}...`, "info");

    try {
      const result = await tradingEngine.cancelOrder(id);

      if (result && result.status === "success") {
        addNotification("Order Cancelled", result.message, "warning");
      } else {
        addNotification("Cancellation Failed", result?.message || "Exchange rejected the cancellation", "error");
      }
    } catch (err: any) {
      addNotification("Cancellation Error", err.message || "Network request failed to the backend", "error");
    }
  };

  const handleModifyOrder = async (
    id: string,
    newPrice: number,
    newSize: number
  ) => {
    addNotification(
      "Modifying Order",
      `Requesting Hyperliquid modification for order #${id}...`,
      "info"
    );

    try {
      const result =
        await tradingEngine.modifyOrder(
          id,
          newPrice,
          newSize
        );

      if (
        result &&
        result.status === "success"
      ) {
        addNotification(
          "Order Modified",
          result.message ||
            `Order #${id} was modified successfully on Hyperliquid.`,
          "success"
        );
      } else {
        addNotification(
          "Modification Failed",
          result?.message ||
            "Hyperliquid rejected the order modification.",
          "error"
        );
      }
    } catch (err: any) {
      addNotification(
        "Modification Error",
        err?.message ||
          "Network request failed while modifying the Hyperliquid order.",
        "error"
      );
    }
  };

  const handleClosePosition = async (id: string) => {
    const pos = positions.find((p) => p.id === id);
    if (!pos) return;

    addNotification("Closing Position", `Submitting market close order for ${pos.symbol} ${pos.type}...`, "info");

    try {
      const result = await tradingEngine.closePosition(id);

      if (result && result.status === "success") {
        addNotification("Position Closed Successfully", result.message, "success");
      } else {
        addNotification("Close Position Failed", result?.message || "Exchange rejected the close request", "error");
      }
    } catch (err: any) {
      addNotification("Close Error", err.message || "Network request failed to the backend", "error");
    }
  };

  const handleCloseAllPositions = async () => {
    if (!walletConnected || !walletAddress) return;
    addNotification("Closing All Positions", "Submitting batch market close orders to clearing nodes...", "info");

    try {
      const result = await tradingEngine.closeAllPositions();
      if (result && result.status === "success") {
        addNotification("All Positions Closed Successfully", result.message, "success");
      } else {
        addNotification("Close All Failed", result?.message || "Failed to submit bulk close request", "error");
      }
    } catch (err: any) {
      addNotification("Close All Error", err.message || "Failed to submit bulk close request", "error");
    }
  };

  const handleSelectTokenFromScreener = (symbol: string, mode: "spot" | "perp") => {
    setSelectedSymbol(symbol);
    setActiveTab(mode === "perp" ? ActiveTab.Perp : ActiveTab.Spot);
  };

  return (
    <div className="min-h-screen bg-brand-bg text-gray-100 flex flex-col justify-between selection:bg-violet-600/30">
      
      {/* Wallet Sign Lock Screen Overlay */}
      <BuilderFeePopup
        isOpen={walletConnected && showBuilderFeePopup}
        onApprove={handleApproveBuilderFee}
        onReject={() => {
          setBuilderFeeDeclined(true);
          setShowBuilderFeePopup(false);
          addNotification(
            "Read-Only Mode Activated",
            "Gasless Builder Fee Protocol was not authorized. Trade forms are set to read-only.",
            "info"
          );
        }}
        walletAddress={walletAddress}
      />

      {/* Header bar navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        walletConnected={walletConnected}
        walletAddress={walletAddress}
        walletType={walletType}
        balanceUSDC={balanceUSDC}
        onConnectWallet={handleConnectWallet}
        onDisconnectWallet={handleDisconnectWallet}
        topTokens={tokens.slice(0, 4)}
        onOpenSettings={() => setSettingsOpen(true)}
        notificationsCount={notifications.length}
        onOpenNotifications={() => setShowNotificationsDropdown(!showNotificationsDropdown)}
        chainId={chainId}
        onSwitchNetwork={handleSwitchNetwork}
        onToggleMobileSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
        isSidebarOpen={mobileSidebarOpen}
        showWalletModal={showWalletModal}
        setShowWalletModal={setShowWalletModal}
        userSettings={userSettings}
        onUpdateSettings={(s) => setUserSettings((prev) => ({ ...prev, ...s }))}
        onOpenPoints={() => setShowPointsModal(true)}
      />

      {/* Global notifications overlay box dropdown */}
      {showNotificationsDropdown && (
        <div className="relative max-w-7xl mx-auto w-full px-4 sm:px-6">
          <div className="absolute right-4 top-1 w-80 rounded-2xl glass-panel p-4 border border-brand-border shadow-2xl z-40 max-h-[400px] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-brand-border pb-2 mb-3">
              <span className="text-xs font-bold text-brand-text uppercase tracking-wider">Anonymous Liquid Logs</span>
              <button 
                onClick={() => setNotifications([])}
                className="text-[10px] text-gray-500 hover:text-brand-text"
              >
                Clear all
              </button>
            </div>
            
            {notifications.length === 0 ? (
              <p className="text-[11px] text-gray-500 py-6 text-center">No active notifications</p>
            ) : (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <div key={n.id} className="text-xs space-y-0.5 bg-brand-surface/60 p-2.5 rounded-xl border border-brand-border">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-brand-text">{n.title}</span>
                      <span className="text-[9px] text-gray-500">{n.timestamp}</span>
                    </div>
                    <p className="text-gray-400 text-[10px] leading-relaxed">{n.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Maintenance Mode Protective Cover */}
      {maintenanceMode && activeTab !== ActiveTab.Admin && (
        <div className="fixed inset-0 z-50 bg-brand-bg flex flex-col items-center justify-center text-center p-6 text-brand-text font-mono" id="maintenance-cover">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 animate-pulse" />
          <div className="max-w-md space-y-6 bg-brand-surface/80 border border-amber-500/10 p-8 rounded-3xl shadow-2xl backdrop-blur-xl relative overflow-hidden">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-400">
              <ShieldCheck className="w-8 h-8 animate-pulse" />
            </div>
            <h1 className="text-xl font-display font-bold text-brand-text uppercase tracking-wider">Scheduled Protocol Upgrade</h1>
            <p className="text-xs text-gray-400 leading-relaxed">
              Anonymous Liquid L1 Exchange is undergoing scheduled gasless ledger optimizations. Liquidity settlement and perpetual consensus matching engines are temporarily in sync state.
            </p>
            <div className="p-3 bg-brand-overlay-subtle border border-brand-border rounded-xl text-[10px] text-amber-300 font-bold uppercase tracking-wider animate-pulse">
              Estimated Completion: ~12 Mins
            </div>
            
            <div className="pt-4 border-t border-brand-border">
              <button 
                onClick={() => setActiveTab(ActiveTab.Admin)}
                className="px-4 py-2 bg-brand-overlay-normal hover:bg-brand-overlay-active text-gray-300 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all cursor-pointer"
              >
                Enter Admin Hub Bypasser
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout Area */}
      <div className="flex-grow flex flex-col md:flex-row w-full overflow-hidden">
        {/* Left Sidebar Navigation */}
        <LeftSidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenSettings={() => setSettingsOpen(true)}
          walletAddress={walletAddress}
          balanceUSDC={balanceUSDC}
          onDisconnectWallet={handleDisconnectWallet}
          isMobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          watchlist={watchlist}
          onToggleWatchlist={(symbol) => {
            if (watchlist.includes(symbol)) {
              setWatchlist(prev => prev.filter(s => s !== symbol));
            } else {
              setWatchlist(prev => [...prev, symbol]);
            }
          }}
          onSelectToken={(symbol) => setSelectedSymbol(symbol)}
          tokens={tokens}
          onOpenPoints={() => setShowPointsModal(true)}
        />

        {/* Conditional Global Announcement Banner */}
        {announcements.some(a => a.isActive) && (
          <div className="bg-cyan-950/90 border-b border-cyan-500/30 px-4 py-2 text-xs text-cyan-300 flex items-center justify-between font-mono z-20">
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-bold text-[10px] uppercase">Announcement</span>
              <span className="truncate">{announcements.find(a => a.isActive)?.message}</span>
            </div>
          </div>
        )}

        {/* Main Panel content viewport */}
        <main className="flex-grow w-full overflow-y-auto p-1.5 pb-16 bg-brand-bg">
          
          {/* LANDING / HOME DASHBOARD PAGE */}
          {activeTab === ActiveTab.Landing && (
            <LandingPage
              tokens={tokens}
              setActiveTab={setActiveTab}
              walletConnected={walletConnected}
              onConnectWallet={handleConnectWallet}
              onDisconnectWallet={handleDisconnectWallet}
              walletAddress={walletAddress}
              balanceUSDC={balanceUSDC}
              setSubLegalTab={setSelectedSubLegalTab}
            />
          )}

          {/* GENERAL DASHBOARD PAGE */}
          {activeTab === ActiveTab.Dashboard && (
            walletConnected ? (
              <GeneralDashboard
                tokens={tokens}
                balanceUSDC={balanceUSDC}
                walletAddress={walletAddress}
                positionsCount={positions.length}
                onSelectToken={handleSelectTokenFromScreener}
                setActiveTab={setActiveTab}
              />
            ) : (
              <ConnectionRequired tabName="Dashboard" onConnect={() => setShowWalletModal(true)} />
            )
          )}

          {/* MARKETS TABLE SCREEN */}
          {activeTab === ActiveTab.Markets && (
            registryStatus !== "ready" ? (
              <MarketRegistryLoadingGuard 
                status={registryStatus} 
                error={registryError} 
                onRetry={handleReloadMarkets} 
              />
            ) : (
              <MarketsPanel 
                tokens={tokens} 
                onSelectToken={handleSelectTokenFromScreener} 
                selectedSymbol={selectedSymbol}
                setSelectedSymbol={setSelectedSymbol}
                positions={positions}
                openOrders={openOrders}
                tradeHistory={tradeHistory}
                onCancelOrder={handleCancelOrder}
                onClosePosition={handleClosePosition}
                onModifyOrder={handleModifyOrder}
                balanceUSDC={balanceUSDC}
                walletConnected={walletConnected}
                tokenBalances={tokenBalances}
                walletAddress={walletAddress}
                onConnectWallet={() => setShowWalletModal(true)}
                onPlaceOrder={handlePlaceOrder}
                builderFeeApproved={builderFeeApproved}
                onRequestApproval={() => setShowBuilderFeePopup(true)}
              />
            )
          )}

          {/* SPOT & PERPETUAL TRADING VIEW TERMINAL */}
          {(activeTab === ActiveTab.Spot || activeTab === ActiveTab.Perp) && (
            registryStatus !== "ready" || !currentToken ? (
              <MarketRegistryLoadingGuard 
                status={registryStatus === "error" ? "error" : "loading"} 
                error={registryError} 
                onRetry={handleReloadMarkets} 
              />
            ) : (
              <RedesignedTerminal
                key="trading-terminal"
                symbol={selectedSymbol}
                isPerp={activeTab === ActiveTab.Perp}
                currentToken={currentToken}
                tokens={tokens}
                balanceUSDC={balanceUSDC}
                tokenBalances={tokenBalances}
                walletAddress={walletAddress}
                onConnectWallet={() => setShowWalletModal(true)}
                onPlaceOrder={handlePlaceOrder}
                onCancelOrder={handleCancelOrder}
                onClosePosition={handleClosePosition}
                onCloseAllPositions={handleCloseAllPositions}
                onModifyOrder={handleModifyOrder}
                positions={positions}
                openOrders={openOrders}
                tradeHistory={tradeHistory}
                orderHistory={orderHistory}
                onSelectToken={(sym) => setSelectedSymbol(sym)}
                setIsPerp={(val) => setActiveTab(val ? ActiveTab.Perp : ActiveTab.Spot)}
              />
            )
          )}

          {/* PORTFOLIO BALANCE SCREEN */}
          {activeTab === ActiveTab.Portfolio && (
            walletConnected ? (
              <PortfolioPanel
                walletConnected={walletConnected}
                walletAddress={walletAddress}
                balanceUSDC={balanceUSDC}
                realWalletUsdc={realWalletUsdc}
                onDeposit={() => {
                  if (walletAddress) hyperliquidService.syncRealTimeHyperliquidState(walletAddress);
                }}
                onWithdraw={() => {
                  if (walletAddress) hyperliquidService.syncRealTimeHyperliquidState(walletAddress);
                }}
                positionsCount={positions.length}
                tokens={tokens}
                tokenBalances={tokenBalances}
                positions={positions}
                openOrders={openOrders}
                onCancelOrder={handleCancelOrder}
              />
            ) : (
              <ConnectionRequired tabName="Portfolio" onConnect={() => setShowWalletModal(true)} />
            )
          )}

          {/* INTRODUCTION & PLATFORM OVERVIEW */}
          {activeTab === ActiveTab.Introduction && (
            <IntroductionPanel setActiveTab={setActiveTab} />
          )}

          {/* BLOG, FAQ AND API DETAILS PANEL */}
          {activeTab === ActiveTab.Blog && (
            mode === "PRIVATE" ? <PrivateModeBlockedMessage /> : <SupportPanel initialTab="blog" />
          )}
          {activeTab === ActiveTab.API && (
            mode === "PRIVATE" ? <PrivateModeBlockedMessage /> : <SupportPanel initialTab="faq" />
          )}
          {activeTab === ActiveTab.Support && (
            <SupportPanel initialTab="faq" />
          )}

          {/* LEGAL PAGES WITH INTEGRATED ROUTER SUB-TABS */}
          {activeTab === ActiveTab.Legal && (
            <LegalPanel activeSection={selectedSubLegalTab} />
          )}

          {/* ADMIN DASHBOARD PORTAL */}
          {activeTab === ActiveTab.Admin && (
            <AdminDashboard
              activityLogs={adminActivityLogs}
              errorLogs={adminErrorLogs}
              announcements={announcements}
              maintenanceMode={maintenanceMode}
              onToggleMaintenance={() => {
                setMaintenanceMode(prev => !prev);
                const newAct: AdminActivityLog = { id: Math.random().toString(), address: walletAddress || "0x89C...45", action: "MAINTENANCE_TOGGLE", details: `Maintenance mode flipped to: ${!maintenanceMode}`, status: "SUCCESS", timestamp: "Just now" };
                setAdminActivityLogs(prev => [newAct, ...prev]);
              }}
              onAddAnnouncement={(msg, severity) => {
                const newAnn: SystemAnnouncement = { id: Math.random().toString(), message: msg, severity, isActive: true, timestamp: "Just now" };
                setAnnouncements(prev => [newAnn, ...prev]);
                const newAct: AdminActivityLog = { id: Math.random().toString(), address: walletAddress || "0x89C...45", action: "ANNOUNCEMENT_POST", details: `Added active bulletin: ${msg}`, status: "SUCCESS", timestamp: "Just now" };
                setAdminActivityLogs(prev => [newAct, ...prev]);
              }}
              onToggleAnnouncement={(id) => {
                setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, isActive: !a.isActive } : a));
              }}
              onDeleteAnnouncement={(id) => {
                setAnnouncements(prev => prev.filter(a => a.id !== id));
              }}
              onSimulateActivity={() => {
                const newAct: AdminActivityLog = { id: Math.random().toString(), address: "0x32A...18", action: "GATEWAY_EVENT", details: "Manual simulator generated clearing check trace successfully.", status: "SUCCESS", timestamp: "Just now" };
                setAdminActivityLogs(prev => [newAct, ...prev]);
              }}
              onSimulateError={() => {
                const newErr: AdminErrorLog = { id: Math.random().toString(), error: "SimulatedGatewayPingFailure", source: "GATEWAY", severity: "HIGH", timestamp: "Just now" };
                setAdminErrorLogs(prev => [newErr, ...prev]);
              }}
              onClearLogs={() => {
                setAdminActivityLogs([]);
                setAdminErrorLogs([]);
              }}
            />
          )}

          {/* PROFILE SETTINGS & ALERTS PORTAL */}
          {activeTab === ActiveTab.Profile && (
            mode === "ANONYMOUS" ? (
              <PrivateModeBlockedMessage />
            ) : (
              <ProfilePanel
                profile={userProfile}
                settings={userSettings}
                priceAlerts={priceAlerts}
                watchlist={watchlist}
                recentSearches={recentSearches}
                tokens={tokens}
                tokenBalances={tokenBalances}
                onUpdateProfile={(p) => {
                  setUserProfile(prev => ({ ...prev, ...p }));
                  const newAct: AdminActivityLog = { id: Math.random().toString(), address: walletAddress || "0x89C...45", action: "PROFILE_UPDATE", details: "User customized nickname or contact parameters.", status: "SUCCESS", timestamp: "Just now" };
                  setAdminActivityLogs(prev => [newAct, ...prev]);
                }}
                onUpdateSettings={(s) => {
                  setUserSettings(prev => ({ ...prev, ...s }));
                  const newAct: AdminActivityLog = { id: Math.random().toString(), address: walletAddress || "0x89C...45", action: "SETTINGS_UPDATE", details: "User visual theme or audio trigger parameters customized.", status: "SUCCESS", timestamp: "Just now" };
                  setAdminActivityLogs(prev => [newAct, ...prev]);
                }}
                onAddPriceAlert={(symbol, price, type) => {
                  const newAlert: PriceAlert = { id: Math.random().toString(), symbol, targetPrice: price, type, isActive: true, timestamp: "Just now" };
                  setPriceAlerts(prev => [...prev, newAlert]);
                  const newAct: AdminActivityLog = { id: Math.random().toString(), address: walletAddress || "0x89C...45", action: "ALERT_CREATE", details: `Configured price monitor on ${symbol} at $${price}`, status: "SUCCESS", timestamp: "Just now" };
                  setAdminActivityLogs(prev => [newAct, ...prev]);
                }}
                onTogglePriceAlert={(id) => {
                  setPriceAlerts(prev => prev.map(a => a.id === id ? { ...a, isActive: !a.isActive } : a));
                }}
                onDeletePriceAlert={(id) => {
                  setPriceAlerts(prev => prev.filter(a => a.id !== id));
                }}
                onToggleWatchlist={(symbol) => {
                  if (watchlist.includes(symbol)) {
                    setWatchlist(prev => prev.filter(s => s !== symbol));
                  } else {
                    setWatchlist(prev => [...prev, symbol]);
                  }
                }}
                onClearRecentSearches={() => {
                  setRecentSearches([]);
                }}
                onSelectToken={(symbol) => {
                  setSelectedSymbol(symbol);
                  setActiveTab(ActiveTab.Perp); // Open the trading terminal directly as requested for markets
                  if (!recentSearches.includes(symbol)) {
                    setRecentSearches(prev => [symbol, ...prev.slice(0, 7)]);
                  }
                }}
                walletConnected={walletConnected}
                walletAddress={walletAddress}
                walletType={walletType}
                balanceUSDC={balanceUSDC}
                onConnectWallet={() => setShowWalletModal(true)}
                onDisconnectWallet={handleDisconnectWallet}
                onAddBalance={(amt) => setBalanceUSDC((prev) => prev + amt)}
                onDeductBalance={(amt) => setBalanceUSDC((prev) => prev - amt)}
                onAddNotification={addNotification}
                positions={positions}
                openOrders={openOrders}
                tradeHistory={tradeHistory}
                onCancelOrder={handleCancelOrder}
                onClosePosition={handleClosePosition}
                onModifyOrder={handleModifyOrder}
                onOpenPoints={() => setShowPointsModal(true)}
              />
            )
          )}

          {/* ORDERS MANAGER PAGE */}
          {activeTab === ActiveTab.Orders && (
            walletConnected ? (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-col gap-1.5 border-b border-brand-border pb-4">
                  <h1 className="text-xl font-bold font-sans text-brand-text uppercase tracking-wider">Trigger Orders</h1>
                  <p className="text-xs text-gray-500">View and manage your active stops, limits, and take-profit thresholds routing via Anonymous Liquid Gateway.</p>
                </div>
                <PositionTable
                  isPerp={true}
                  positions={positions}
                  openOrders={openOrders}
                  tradeHistory={tradeHistory}
                  onCancelOrder={handleCancelOrder}
                  onClosePosition={handleClosePosition}
                  onModifyOrder={handleModifyOrder}
                  initialTab="OPEN_ORDERS"
                />
              </div>
            ) : (
              <ConnectionRequired tabName="Orders" onConnect={() => setShowWalletModal(true)} />
            )
          )}

          {/* TRADE HISTORY LEDGER PAGE */}
          {activeTab === ActiveTab.TradeHistory && (
            mode === "PRIVATE" ? (
              <PrivateModeBlockedMessage />
            ) : walletConnected ? (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-col gap-1.5 border-b border-brand-border pb-4">
                  <h1 className="text-xl font-bold font-sans text-brand-text uppercase tracking-wider">Settled Audits</h1>
                  <p className="text-xs text-gray-500">Comprehensive cryptographic ledger of all filled, cancelled, or closed positions processed by Anonymous Liquid nodes.</p>
                </div>
                <PositionTable
                  isPerp={true}
                  positions={positions}
                  openOrders={openOrders}
                  tradeHistory={tradeHistory}
                  onCancelOrder={handleCancelOrder}
                  onClosePosition={handleClosePosition}
                  onModifyOrder={handleModifyOrder}
                  initialTab="HISTORY"
                />
              </div>
            ) : (
              <ConnectionRequired tabName="Trade History" onConnect={() => setShowWalletModal(true)} />
            )
          )}

          {/* REWARDS PANEL */}
          {activeTab === ActiveTab.Rewards && (
            <RewardsPanel
              walletConnected={walletConnected}
              walletAddress={walletAddress}
              balanceUSDC={balanceUSDC}
              onAddBalance={(amt) => setBalanceUSDC((prev) => prev + amt)}
              onAddNotification={addNotification}
              onConnectWallet={() => setShowWalletModal(true)}
            />
          )}

          {/* ANALYTICS PANEL */}
          {activeTab === ActiveTab.Analytics && (
            mode !== "STANDARD" ? (
              <PrivateModeBlockedMessage />
            ) : (
              <AnalyticsPanel
                walletConnected={walletConnected}
                walletAddress={walletAddress}
              />
            )
          )}

          {/* DEVELOPER CENTER */}
          {activeTab === ActiveTab.DeveloperCenter && (
            <DeveloperCenter />
          )}

          {/* BUILDER PLATFORM */}
          {activeTab === ActiveTab.Builder && (
            <BuilderPanel
              walletConnected={walletConnected}
              balanceUSDC={balanceUSDC}
              onAddBalance={(amt) => setBalanceUSDC((prev) => prev + amt)}
              onAddNotification={addNotification}
              onConnectWallet={() => setShowWalletModal(true)}
            />
          )}

        </main>
      </div>

      {/* Mobile Sticky Bottom Navigation */}
      <div className="md:hidden fixed bottom-1.5 left-1.5 right-1.5 z-40 h-12 bg-brand-bg/95 backdrop-blur-lg border border-brand-border rounded-lg px-2 flex items-center justify-between shadow-[0_4px_20px_rgb(0,0,0,0.6)]">
        {/* Market */}
        <button
          onClick={() => setActiveTab(ActiveTab.Markets)}
          id="mobile-nav-markets"
          className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer h-full ${
            activeTab === ActiveTab.Markets 
              ? "text-[#38bcfc] font-bold shadow-[0_-10px_20px_rgba(0,56,104,0.15)]" 
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          <Compass className="w-4 h-4" />
          <span className="text-[8px] font-bold uppercase tracking-wider">Market</span>
        </button>

        {/* Trade */}
        <button
          onClick={() => setActiveTab(ActiveTab.Perp)}
          id="mobile-nav-trade"
          className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer h-full ${
            activeTab === ActiveTab.Perp || activeTab === ActiveTab.Spot
              ? "text-[#38bcfc] font-bold shadow-[0_-10px_20px_rgba(0,56,104,0.15)]" 
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          <Activity className="w-4 h-4" />
          <span className="text-[8px] font-bold uppercase tracking-wider">Trade</span>
        </button>

        {/* Funds (Only visible after wallet connection) */}
        {walletConnected && (
          <button
            onClick={() => setActiveTab(ActiveTab.Portfolio)}
            id="mobile-nav-funds"
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer h-full ${
              activeTab === ActiveTab.Portfolio
                ? "text-[#38bcfc] font-bold shadow-[0_-10px_20px_rgba(0,56,104,0.15)]" 
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span className="text-[8px] font-bold uppercase tracking-wider">Funds</span>
          </button>
        )}

        {/* Account */}
        {mode !== "ANONYMOUS" && (
          <button
            onClick={() => setActiveTab(ActiveTab.Profile)}
            id="mobile-nav-account"
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer h-full ${
              activeTab === ActiveTab.Profile 
                ? "text-[#38bcfc] font-bold shadow-[0_-10px_20px_rgba(0,56,104,0.15)]" 
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            <User className="w-4 h-4" />
            <span className="text-[8px] font-bold uppercase tracking-wider">Account</span>
          </button>
        )}
      </div>

      {/* Global Settings Side modal drawer popup */}
      {settingsOpen && (
        <TradingPreferencesModal
          onClose={() => setSettingsOpen(false)}
          initialSlippage={slippageTolerance}
          onApplySlippage={(val) => setSlippageTolerance(val)}
        />
      )}

      {/* VIP Points Hub Modal */}
      <PointsModal
        isOpen={showPointsModal}
        onClose={() => setShowPointsModal(false)}
        walletAddress={walletAddress}
      />

      {/* Wallet Selector Modal (Compact, real Web3 wallet gateway with mobile deep links) */}
      <WalletConnectModal
        isOpen={showWalletModal}
        onClose={() => setShowWalletModal(false)}
        walletState={{
          connected: walletConnected,
          address: walletAddress,
          walletType: walletType,
          chainId: chainId,
          error: walletModalError,
          isSimulated: false,
        }}
        onConnect={(type, isSim, customAddr) => handleConnectWallet(type, isSim, customAddr)}
        onDisconnect={handleDisconnectWallet}
      />

      <TrustShieldPopup
        isOpen={showTrustShieldPopup}
        onClose={() => setShowTrustShieldPopup(false)}
      />

      {/* Mandatory Signature / Builder Fee Approval Popup */}
      <BuilderFeePopup
        isOpen={showBuilderFeePopup}
        onApprove={handleApproveBuilderFee}
        onReject={handleRejectBuilderFee}
        walletAddress={walletAddress}
      />

    </div>
  );
}

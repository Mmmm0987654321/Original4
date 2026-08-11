/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useTrustShield } from "../../lib/TrustShieldManager";
import { TrustShieldValue } from "../common/TrustShieldValue";
import { 
  Compass, 
  TrendingUp, 
  Briefcase, 
  Award, 
  UserPlus, 
  Globe, 
  Bell, 
  Settings, 
  Menu, 
  X, 
  ChevronDown,
  LayoutGrid,
  Wallet,
  Activity,
  LogOut,
  HelpCircle,
  Check,
  AlertCircle,
  Cpu,
  Search,
  Sun,
  Moon,
  Shield,
  Zap,
  User,
  Trophy
} from "lucide-react";
import { ActiveTab, TokenMetadata, UserSettings } from "../../types";
import { web3Manager, NETWORKS } from "../../lib/web3";
import { useLanguage, LANGUAGES, LanguageCode } from "../../lib/LanguageContext";

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  walletConnected: boolean;
  walletAddress: string;
  walletType: "MetaMask" | "Rabby" | "Coinbase" | "WalletConnect" | "Injected" | "ReadOnly" | "Phantom" | null;
  balanceUSDC: number;
  onConnectWallet: (type: "MetaMask" | "Rabby" | "Coinbase" | "WalletConnect" | "Injected" | "ReadOnly" | "Phantom", simulate?: boolean, customAddress?: string) => void;

  onDisconnectWallet: () => void;
  topTokens: TokenMetadata[];
  onOpenSettings: () => void;
  notificationsCount: number;
  onOpenNotifications: () => void;
  chainId: number;
  onSwitchNetwork: (chainId: number) => void;
  onToggleMobileSidebar?: () => void;
  isSidebarOpen?: boolean;
  allTokens?: TokenMetadata[];
  onSelectToken?: (symbol: string) => void;
  showWalletModal: boolean;
  setShowWalletModal: (show: boolean) => void;
  userSettings?: UserSettings;
  onUpdateSettings?: (settings: Partial<UserSettings>) => void;
  onOpenPoints?: () => void;
}

export default function Navbar({
  activeTab,
  setActiveTab,
  walletConnected,
  walletAddress,
  walletType,
  balanceUSDC,
  onConnectWallet,
  onDisconnectWallet,
  topTokens = [],
  onOpenSettings,
  notificationsCount,
  onOpenNotifications,
  chainId,
  onSwitchNetwork,
  onToggleMobileSidebar,
  isSidebarOpen,
  allTokens = [],
  onSelectToken,
  showWalletModal,
  setShowWalletModal,
  userSettings,
  onUpdateSettings,
  onOpenPoints,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [walletDropdownOpen, setWalletDropdownOpen] = useState(false);
  const [networkDropdownOpen, setNetworkDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const currentTheme = userSettings?.theme || "dark";
  const [pingMs, setPingMs] = useState(14);
  const searchRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const langRefMobile = useRef<HTMLDivElement>(null);
  const { language: currentLanguage, setLanguage: setCurrentLanguage, t } = useLanguage();
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [langDropdownOpenMobile, setLangDropdownOpenMobile] = useState(false);
  const [customAddressInput, setCustomAddressInput] = useState("");
  
  // Simulated installs
  const [installations, setInstallations] = useState({
    MetaMask: true,
    Rabby: false,
    Phantom: true,
    WalletConnect: true,
  });

  const [connectionError, setConnectionError] = useState<string | null>(null);

  useEffect(() => {
    // Generate organic ping variance
    const interval = setInterval(() => {
      setPingMs(Math.floor(10 + Math.random() * 8));
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // Handle outside click for dropdowns
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
      }
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (langRefMobile.current && !langRefMobile.current.contains(event.target as Node)) {
        setLangDropdownOpenMobile(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { mode: trustShieldMode, formatWalletAddress } = useTrustShield();

  const formatAddress = (addr: string) => {
    if (!addr) return "";
    if (addr.startsWith("0x")) {
      return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
    }
    if (addr.length > 10) {
      return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
    }
    return addr;
  };

  const getNetworkName = (id: number) => {
    return (NETWORKS as any)[id]?.name || `Chain ${id}`;
  };

  const handleNavClick = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleWalletSelect = async (type: "MetaMask" | "Rabby" | "WalletConnect" | "Phantom", forceSimulate: boolean) => {
    try {
      setConnectionError(null);
      await onConnectWallet(type, forceSimulate);
      setShowWalletModal(false);
    } catch (e: any) {
      setConnectionError(e.message || "Authorization rejected.");
    }
  };

  // Filter token list for search
  const filteredTokens = searchQuery.trim() === ""
    ? []
    : (allTokens.length ? allTokens : topTokens).filter(
        (t) =>
          t.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.name.toLowerCase().includes(searchQuery.toLowerCase())
      );

  const handleSelectSearchResult = (symbol: string) => {
    if (onSelectToken) {
      onSelectToken(symbol);
    } else {
      setActiveTab(ActiveTab.Perp);
    }
    setSearchQuery("");
    setSearchFocused(false);
  };

  const cycleTheme = () => {
    if (onUpdateSettings) {
      onUpdateSettings({ theme: currentTheme === "dark" ? "light" : "dark" });
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-brand-border bg-brand-bg/90 backdrop-blur-md">
      <div className="w-full flex h-14 items-center justify-between px-1.5 md:px-2.5">
        
        {/* Brand Logo & Name */}
        <div 
          onClick={() => handleNavClick(ActiveTab.Perp)} 
          className="flex items-center gap-2 sm:gap-3 cursor-pointer group shrink-0"
          id="navbar-logo"
        >
          <div className="relative flex items-center justify-center w-8 h-8 sm:w-8.5 sm:h-8.5 rounded-lg sm:rounded-xl bg-gradient-to-tr from-accent/40 to-accent text-brand-text font-display font-black text-sm sm:text-lg shadow-md shadow-indigo-500/10 group-hover:scale-102 transition-transform">
            AL
            <div className="absolute inset-0 rounded-lg sm:rounded-xl border border-brand-border" />
          </div>
        </div>

        {/* Premium Search Markets Input (Desktop Only) */}
        <div className="hidden md:block relative w-64 max-w-xs" ref={searchRef}>
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
            searchFocused 
              ? "bg-brand-surface border-indigo-500/45 shadow-sm shadow-indigo-500/5" 
              : "bg-brand-bg/50 border-brand-border hover:border-brand-border"
          }`}>
            <Search className="w-3.5 h-3.5 text-gray-500" />
            <input
              type="text"
              placeholder="Search markets..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              onFocus={() => setSearchFocused(true)}
              className="bg-transparent text-xs text-brand-text placeholder-gray-500 focus:outline-none w-full font-mono font-medium"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className="text-gray-500 hover:text-brand-text cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Quick-search results dropdown */}
          {searchFocused && searchQuery.trim() !== "" && (
            <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl bg-brand-bg border border-brand-border shadow-2xl p-1.5 z-50 max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-150">
              <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider px-2 py-1 border-b border-brand-border mb-1 select-none">Matching Assets</p>
              {filteredTokens.length > 0 ? (
                filteredTokens.map((t) => (
                  <button
                    key={t.symbol}
                    onClick={() => handleSelectSearchResult(t.symbol)}
                    className="flex w-full items-center justify-between p-2 rounded-xl text-left hover:bg-brand-overlay-subtle transition-colors cursor-pointer group"
                  >
                    <div>
                      <span className="text-xs font-bold text-brand-text group-hover:text-cyan-400">{t.symbol}</span>
                      <span className="text-[10px] text-gray-500 block">{t.name}</span>
                    </div>
                    <div className="text-right font-mono text-xs font-semibold">
                      <div className="text-brand-text">${t.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                      <div className={`text-[10px] ${t.change24h >= 0 ? "text-emerald-400" : "text-rose-500"}`}>
                        {t.change24h >= 0 ? "+" : ""}{t.change24h.toFixed(2)}%
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-3 text-center text-xs text-gray-500 font-mono">No assets found</div>
              )}
            </div>
          )}
        </div>

        {/* Header Actions Container */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          
          {/* Extra Desktop-Only Actions */}
          <div className="hidden lg:flex items-center gap-2.5">
            {/* Active Network Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  if (walletConnected) setNetworkDropdownOpen(!networkDropdownOpen);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-mono transition-all ${
                  walletConnected
                    ? "bg-brand-surface hover:bg-brand-surface border-brand-border text-gray-200 cursor-pointer"
                    : "bg-brand-overlay-subtle border-transparent text-gray-500 cursor-not-allowed"
                }`}
              >
                <Globe className={`w-3.5 h-3.5 ${walletConnected ? "text-cyan-400 animate-pulse" : "text-gray-600"}`} />
                <span>{walletConnected ? getNetworkName(chainId) : "Network"}</span>
                {walletConnected && <ChevronDown className="w-3 h-3 text-gray-500" />}
              </button>

              {walletConnected && networkDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNetworkDropdownOpen(false)} />
                  <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-brand-bg p-1.5 shadow-2xl border border-brand-border z-50 animate-in fade-in slide-in-from-top-3 duration-100">
                    <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider px-2.5 py-1.5 border-b border-brand-border select-none">Select Network</p>
                    {Object.entries(NETWORKS).map(([idStr, net]) => {
                      const netId = Number(idStr);
                      return (
                        <button
                          key={netId}
                          onClick={() => {
                            onSwitchNetwork(netId);
                            setNetworkDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold tracking-wide cursor-pointer text-left transition-all ${
                            chainId === netId 
                              ? "bg-indigo-600/10 text-indigo-400" 
                              : "text-gray-400 hover:text-brand-text hover:bg-brand-overlay-normal"
                          }`}
                        >
                          <span>{net.name}</span>
                          {chainId === netId && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Admin Node Quick Trigger */}
            <button
              onClick={() => handleNavClick(ActiveTab.Admin)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all duration-150 cursor-pointer border ${
                activeTab === ActiveTab.Admin
                  ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                  : "bg-brand-overlay-subtle border-transparent text-gray-400 hover:text-brand-text hover:bg-brand-overlay-normal"
              }`}
              id="nav-admin-btn"
            >
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>Node Audit</span>
            </button>

            {/* Notifications Button */}
            <button 
              onClick={onOpenNotifications}
              className="relative p-2 rounded-xl text-gray-400 hover:text-brand-text hover:bg-brand-overlay-normal border border-transparent hover:border-brand-border transition-all cursor-pointer"
              id="nav-notifications-btn"
            >
              <Bell className="w-4 h-4" />
              {notificationsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-accent ring-4 ring-brand-bg" />
              )}
            </button>
          </div>

          {/* Core Right Navigation Buttons (Always visible on all screen sizes, in exact requested order: Wallet -> Settings -> Dark Theme -> Language -> Menu) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* 1. 👛 Wallet Button */}
            {walletConnected ? (
              <div className="flex items-center gap-1 sm:gap-1.5">
                <div className="relative shrink-0">
                  <button
                    onClick={() => setWalletDropdownOpen(!walletDropdownOpen)}
                    className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-accent/10 border border-accent/25 hover:border-accent text-[10px] sm:text-xs font-semibold transition-all cursor-pointer text-brand-text shadow-sm shrink-0"
                    id="wallet-user-dropdown-btn"
                  >
                    <span className="w-1 sm:w-1.5 h-1 sm:h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="font-mono text-[9px] sm:text-[11px] tracking-wide">
                      {formatAddress(walletAddress)}
                    </span>
                    <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-gray-400" />
                  </button>

                  {walletDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setWalletDropdownOpen(false)} />
                      <div className="absolute right-0 mt-2 w-48 sm:w-56 rounded-xl sm:rounded-2xl bg-brand-bg p-1.5 sm:p-2 shadow-2xl border border-brand-border z-50 animate-in fade-in slide-in-from-top-3 duration-100">
                        <div className="px-2.5 py-1.5 sm:px-3 sm:py-2 border-b border-brand-border select-none">
                          <p className="text-[8px] sm:text-[9px] text-gray-400 font-bold tracking-wider uppercase">L1 Ledger Balance</p>
                          <p className="text-xs sm:text-sm font-bold text-brand-text mt-0.5">
                            <TrustShieldValue
                              fieldKey="portfolio"
                              value={`${balanceUSDC.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC`}
                            />
                          </p>
                          <span className="text-[8px] sm:text-[9px] text-cyan-400 font-mono mt-1 block">
                            Wallet Client: {walletType}
                          </span>
                        </div>

                        {trustShieldMode !== "ANONYMOUS" && (
                          <div className="py-1">
                            <button 
                              onClick={() => { handleNavClick(ActiveTab.Profile); setWalletDropdownOpen(false); }}
                              className="flex w-full items-center gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs text-gray-300 hover:text-brand-text hover:bg-brand-overlay-normal transition-all cursor-pointer font-semibold"
                            >
                              <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-violet-400" />
                              Account & Balances
                            </button>
                          </div>
                        )}

                        <div className="py-1">
                          <button 
                            onClick={() => { if (onOpenPoints) onOpenPoints(); setWalletDropdownOpen(false); }}
                            className="flex w-full items-center gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs text-gray-300 hover:text-brand-text hover:bg-brand-overlay-normal transition-all cursor-pointer font-semibold"
                          >
                            <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
                            Airdrop/Point Hub
                          </button>
                        </div>

                        <div className="border-t border-brand-border pt-1">
                          <button
                            onClick={() => { onDisconnectWallet(); setWalletDropdownOpen(false); }}
                            className="flex w-full items-center gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-all cursor-pointer font-semibold"
                          >
                            <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            Disconnect
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Quick Disconnect Button */}
                <button
                  onClick={onDisconnectWallet}
                  className="p-1 sm:p-1.5 rounded-lg sm:rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-all cursor-pointer shrink-0 flex items-center justify-center border border-rose-500/15 hover:border-rose-500/30"
                  title="Disconnect Wallet"
                  id="quick-disconnect-btn"
                >
                  <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowWalletModal(true)}
                className="px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-accent hover:opacity-90 text-brand-bg text-[10px] sm:text-xs font-bold transition-all active:scale-98 cursor-pointer select-none shrink-0"
                id="connect-wallet-btn"
              >
                Connect
              </button>
            )}

            {/* 2. ⚙ Settings Button */}
            <button 
              onClick={onOpenSettings}
              className="p-1.5 sm:p-2 rounded-xl border shadow-md transition-all active:scale-95 cursor-pointer shrink-0 flex items-center justify-center group hover:brightness-125"
              style={{
                borderColor: "color-mix(in srgb, var(--accent-primary) 25%, var(--border-brand))",
                backgroundColor: "color-mix(in srgb, var(--accent-primary) 6%, transparent)",
                color: "var(--accent-primary)"
              }}
              title="Terminal Settings"
            >
              <Settings className="w-4 h-4 sm:w-4.5 sm:h-4.5 group-hover:scale-110 group-hover:rotate-45 transition-transform" strokeWidth={2.5} />
            </button>

            {/* 3. 🌓 Theme Toggle */}
            <button
              onClick={cycleTheme}
              className="flex items-center justify-center p-1.5 sm:p-2 rounded-xl border shadow-md transition-all active:scale-95 cursor-pointer shrink-0 group hover:brightness-125"
              style={{
                borderColor: "color-mix(in srgb, var(--accent-primary) 25%, var(--border-brand))",
                backgroundColor: "color-mix(in srgb, var(--accent-primary) 6%, transparent)",
                color: "var(--accent-primary)"
              }}
              title="Toggle Theme"
              id="theme-toggle"
            >
              {currentTheme === "dark" ? (
                <Moon className="w-4 h-4 group-hover:fill-current group-hover:scale-110 transition-all" strokeWidth={3.0} />
              ) : (
                <Sun className="w-4 h-4 group-hover:fill-current group-hover:scale-110 transition-all" strokeWidth={3.0} />
              )}
            </button>

            {/* 5. ☰ Sidebar Menu Button */}
            <button
              onClick={() => {
                if (onToggleMobileSidebar) {
                  onToggleMobileSidebar();
                } else {
                  setMobileMenuOpen(!mobileMenuOpen);
                }
              }}
              className="p-1.5 sm:p-2 rounded-xl border shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center shrink-0 group hover:brightness-125"
              style={{
                borderColor: "color-mix(in srgb, var(--accent-primary) 25%, var(--border-brand, #223247))",
                backgroundColor: "color-mix(in srgb, var(--accent-primary) 6%, transparent)",
                color: "var(--accent-primary)"
              }}
              id="mobile-menu-toggle"
              title="Menu"
            >
              {(isSidebarOpen || mobileMenuOpen) ? (
                <X className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform" strokeWidth={3.0} />
              ) : (
                <Menu className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform" strokeWidth={3.0} />
              )}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-14 bg-brand-bg/95 backdrop-blur-lg border-b border-brand-border h-[calc(100vh-3.5rem)] z-40 overflow-y-auto p-4 flex flex-col justify-between">
          <div className="space-y-2">
            {[
              { id: ActiveTab.Dashboard, label: t("dashboard"), icon: LayoutGrid },
              { id: ActiveTab.Markets, label: t("markets"), icon: Compass },
              { id: ActiveTab.Perp, label: t("trade"), icon: Activity },
              { id: ActiveTab.Profile, label: "Account & Portfolio", icon: User },
            ].filter(item => !(trustShieldMode === "ANONYMOUS" && item.id === ActiveTab.Profile)).map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`flex w-full items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                    isSelected 
                      ? "bg-indigo-600/10 text-indigo-400 border border-indigo-500/15" 
                      : "text-gray-400 hover:text-brand-text hover:bg-brand-overlay-normal"
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-4 pt-6 border-t border-brand-border">
            {walletConnected ? (
              <div className="bg-brand-surface border border-brand-border rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-gray-400">Balance</span>
                  <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full uppercase">
                    {walletType}
                  </span>
                </div>
                <p className="text-xl font-bold text-brand-text mb-3">
                  <TrustShieldValue
                    fieldKey="portfolio"
                    value={`${balanceUSDC.toLocaleString()} USDC`}
                  />
                </p>
                <div className="flex gap-2 text-xs font-mono text-gray-400 bg-brand-overlay-subtle p-2.5 rounded-xl mb-3 items-center">
                  <Wallet className="w-4 h-4 text-indigo-400" />
                  {formatAddress(walletAddress)}
                </div>

                <button
                  onClick={onDisconnectWallet}
                  className="w-full py-2.5 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 font-semibold text-xs transition-all cursor-pointer"
                >
                  Disconnect Wallet
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setShowWalletModal(true); setMobileMenuOpen(false); }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-brand-text font-semibold text-xs text-center block cursor-pointer"
              >
                Connect Wallet
              </button>
            )}

            <div className="flex items-center justify-around text-gray-400 text-[11px] py-2">
              {trustShieldMode !== "PRIVATE" && (
                <button onClick={() => { handleNavClick(ActiveTab.Support); }} className="flex items-center gap-1 hover:text-brand-text cursor-pointer">
                  <HelpCircle className="w-4 h-4" /> Support
                </button>
              )}
              <button onClick={() => { handleNavClick(ActiveTab.Admin); }} className="flex items-center gap-1 text-amber-400 hover:text-amber-300 cursor-pointer">
                <Shield className="w-4 h-4" /> Node
              </button>
              {trustShieldMode !== "ANONYMOUS" && (
                <button onClick={() => { handleNavClick(ActiveTab.Profile); }} className="flex items-center gap-1 hover:text-brand-text cursor-pointer">
                  <Settings className="w-4 h-4" /> Profile
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </header>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { 
  Briefcase, 
  Activity, 
  Coins, 
  TrendingUp, 
  TrendingDown, 
  Cpu, 
  UserPlus, 
  Wallet, 
  Zap, 
  Layers, 
  ArrowUpRight, 
  ArrowDownRight, 
  LineChart, 
  BookOpen, 
  Network,
  Clock,
  ShieldAlert,
  HelpCircle,
  Copy,
  Check
} from "lucide-react";
import { ActiveTab, TokenMetadata } from "../../types";
import Footer from "../layout/Footer";

interface LandingPageProps {
  tokens: TokenMetadata[];
  setActiveTab: (tab: ActiveTab) => void;
  walletConnected: boolean;
  onConnectWallet: (type: "MetaMask" | "Rabby" | "Coinbase" | "WalletConnect" | "Injected" | "ReadOnly" | "Phantom", simulate?: boolean, customAddress?: string) => void;

  onDisconnectWallet: () => void;
  walletAddress: string;
  balanceUSDC: number;
  setSubLegalTab?: (tab: string) => void;
}

export default function LandingPage({
  tokens,
  setActiveTab,
  walletConnected,
  onConnectWallet,
  onDisconnectWallet,
  walletAddress,
  balanceUSDC,
  setSubLegalTab,
}: LandingPageProps) {
  const [selectedWallet, setSelectedWallet] = useState<"MetaMask" | "Rabby" | "WalletConnect" | "Phantom">("MetaMask");
  const [isSimulating, setIsSimulating] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleConnect = () => {
    onConnectWallet(selectedWallet, isSimulating);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText("https://anonliquid.exchange/join/ANON_VIP_PRO");
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="space-y-2 text-gray-200 w-full" id="landing-page-dashboard">
      
      {/* Top Banner section */}
      <div className="relative rounded-xl overflow-hidden border border-brand-border bg-gradient-to-r from-[#111827]/90 to-[#0e1320]/80 p-3.5 md:p-4">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(45,224,196,0.06),transparent_50%)] pointer-events-none" />
        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[300px] h-[300px] bg-brand-primary/5 rounded-full filter blur-[100px] pointer-events-none" />
        
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-2 items-center">
          <div className="md:col-span-2 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-[10px] font-bold uppercase tracking-widest font-display">
              <Zap className="w-3 h-3 text-brand-primary animate-pulse" />
              <span>STRICT NON-CUSTODIAL SECURE GATEWAY</span>
            </div>
            <h1 className="font-display font-medium text-3xl sm:text-4xl text-brand-text tracking-tight leading-tight">
              Redefining Crypto Trading on <span className="text-brand-primary font-bold bg-gradient-to-r from-[#2DE0C4] to-[#18C8B2] bg-clip-text text-transparent">Anonymous Liquid Network</span>
            </h1>
            <p className="text-xs text-gray-400 max-w-xl leading-relaxed">
              Experience the absolute performance of sub-second settlement, fully transparent pricing, and instant liquidity execution without gas fees. Connect your secure Web3 wallet to begin.
            </p>
          </div>
          
          <div className="flex flex-col gap-1.5 bg-brand-bg/80 border border-brand-border rounded-xl p-3 backdrop-blur-md">
            <span className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">GATEWAY PROTOCOL</span>
            {walletConnected ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-profit animate-pulse" />
                  <span className="text-xs font-mono font-bold text-brand-text block truncate">
                    {walletAddress.slice(0, 10)}...{walletAddress.slice(-6)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-400">Security Mode:</span>
                  <span className="text-brand-primary font-bold">100% Sovereign</span>
                </div>
                <button
                  onClick={onDisconnectWallet}
                  className="w-full mt-2 py-2 rounded-xl bg-brand-loss/10 hover:bg-brand-loss/20 text-brand-loss text-[11px] font-bold uppercase transition-all cursor-pointer"
                >
                  Disconnect Wallet
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[11px] text-gray-400">Launch direct, gas-free ledger trade sessions anonymously.</p>
                <div className="flex gap-2">
                  <select 
                    value={selectedWallet} 
                    onChange={(e) => setSelectedWallet(e.target.value as any)}
                    className="flex-1 bg-brand-surface border border-brand-border rounded-xl px-2.5 py-1.5 text-xs text-brand-text font-semibold focus:outline-none focus:border-brand-primary/30"
                  >
                    <option value="MetaMask">MetaMask</option>
                    <option value="Rabby">Rabby</option>
                    <option value="Phantom">Phantom</option>
                    <option value="WalletConnect">WalletConnect</option>
                  </select>
                  <button
                    onClick={handleConnect}
                    className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-brand-primary to-brand-accent hover:opacity-90 text-[#070B12] text-xs font-bold transition-all cursor-pointer shadow-lg shadow-brand-primary/10"
                  >
                    Connect
                  </button>
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input 
                    type="checkbox" 
                    checked={isSimulating} 
                    onChange={(e) => setIsSimulating(e.target.checked)}
                    className="accent-brand-primary rounded" 
                  />
                  <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Simulate with sandbox funds</span>
                </label>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CORE REDESIGNED HOME DASHBOARD CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2" id="home-dashboard-grid-cards">
        
        {/* CARD 1: PORTFOLIO */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-3.5 relative overflow-hidden flex flex-col justify-between h-36 group hover:border-brand-primary/15 transition-all">
          <div className="absolute top-0 right-0 w-20 h-20 bg-brand-primary/5 rounded-full filter blur-lg pointer-events-none" />
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Total Portfolio Equity</span>
              <h3 className="font-display text-2xl font-black text-brand-text mt-1">
                ${walletConnected ? (balanceUSDC + 12450.75).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "17,450.75"}
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-brand-primary">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-3 mt-4 text-[11px]">
            <span className="text-gray-500">Margin Account Health</span>
            <span className="text-brand-profit font-mono font-bold">99.8% Strong</span>
          </div>
        </div>

        {/* CARD 2: 24H VOLUME */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-3.5 relative overflow-hidden flex flex-col justify-between h-36 group hover:border-brand-primary/15 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Your 24H Trading Volume</span>
              <h3 className="font-display text-2xl font-black text-brand-text mt-1">
                ${walletConnected ? (48190.50).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-brand-accent">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-3 mt-4 text-[11px]">
            <span className="text-gray-500">Protocol Total 24h Vol</span>
            <span className="text-brand-primary font-mono font-bold">$1,284,591,041</span>
          </div>
        </div>

        {/* CARD 3: TODAY'S PNL */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-3.5 relative overflow-hidden flex flex-col justify-between h-36 group hover:border-brand-primary/15 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Today's Realized PNL</span>
              <h3 className={`font-display text-2xl font-black mt-1 ${walletConnected ? "text-brand-profit" : "text-gray-400"}`}>
                {walletConnected ? "+$1,245.80" : "$0.00"}
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-brand-profit">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-3 mt-4 text-[11px]">
            <span className="text-gray-500">Net Return ROI</span>
            <span className="text-brand-profit font-mono font-bold">{walletConnected ? "+10.01%" : "0.00%"}</span>
          </div>
        </div>

        {/* CARD 4: OPEN POSITIONS */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-3.5 relative overflow-hidden flex flex-col justify-between h-36 group hover:border-brand-primary/15 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Open Position Count</span>
              <h3 className="font-display text-2xl font-black text-brand-text mt-1">
                {walletConnected ? "2 Active" : "0 Contracts"}
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-indigo-400">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-3 mt-4 text-[11px]">
            <span className="text-gray-500">Initial Collateral Margin</span>
            <span className="text-gray-300 font-mono">{walletConnected ? "$1,500.00 USDC" : "$0.00"}</span>
          </div>
        </div>

        {/* CARD 5: AVAILABLE BALANCE */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-3.5 relative overflow-hidden flex flex-col justify-between h-36 group hover:border-brand-primary/15 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Available Liquid Capital</span>
              <h3 className="font-display text-2xl font-black text-brand-primary mt-1">
                ${balanceUSDC.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-brand-accent">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-3 mt-4 text-[11px]">
            <span className="text-gray-500">Node Clearing Type</span>
            <span className="text-gray-400 font-mono">Arbitrum EVM Sync</span>
          </div>
        </div>

        {/* CARD 6: REFERRAL EARNINGS */}
        <div className="bg-brand-surface border border-brand-border rounded-xl p-3.5 relative overflow-hidden flex flex-col justify-between h-36 group hover:border-brand-primary/15 transition-all">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Referral & Builder Rebates</span>
              <h3 className="font-display text-2xl font-black text-brand-text mt-1">
                ${walletConnected ? "482.40" : "120.50"}
              </h3>
            </div>
            <div className="p-2 rounded-xl bg-brand-overlay-subtle text-violet-400">
              <UserPlus className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-border pt-3 mt-4 text-[11px]">
            <span className="text-gray-500">Rebate Tier Rate</span>
            <span className="text-violet-400 font-mono font-bold">40% Revenue Share</span>
          </div>
        </div>

        {/* CARD 7: RECENT ACTIVITY */}
        <div className="md:col-span-2 bg-brand-surface border border-brand-border rounded-xl p-3.5 flex flex-col justify-between h-36 group hover:border-brand-primary/15 transition-all">
          <div>
            <div className="flex justify-between items-center mb-2.5">
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">Node Consensus Activity</span>
              <span className="w-2 h-2 rounded-full bg-brand-profit animate-pulse" />
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between items-center text-gray-400">
                <span className="font-mono">Order execution filled on BTC-PERP</span>
                <span className="text-[10px] text-gray-500 font-mono">Just now</span>
              </div>
              <div className="flex justify-between items-center text-gray-400">
                <span className="font-mono">Oracle clearing checkpoint verified</span>
                <span className="text-[10px] text-gray-500 font-mono">2m ago</span>
              </div>
              <div className="flex justify-between items-center text-gray-400">
                <span className="font-mono">Gasless fee rebated for transaction 0x82...1b</span>
                <span className="text-[10px] text-gray-500 font-mono">10m ago</span>
              </div>
            </div>
          </div>
          <button 
            onClick={() => setActiveTab(ActiveTab.TradeHistory)}
            className="text-[10px] text-brand-primary hover:text-brand-text font-bold uppercase tracking-widest text-left mt-2 cursor-pointer"
          >
            Audit full ledger &rarr;
          </button>
        </div>

      </div>

      {/* ADDITIONAL VISITOR INFO: CHOOSE TO BROWSE MARKETS OR READ THE DOCS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2">
        <div className="bg-brand-surface border border-brand-border rounded-xl p-4 space-y-2">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-brand-primary uppercase tracking-widest font-bold">Step into the Markets</span>
              <h3 className="font-display text-lg font-bold text-brand-text uppercase tracking-wider">Explore Trade Desks</h3>
              <p className="text-xs text-gray-400">
                Instantly browse perpetual prices, spot rates, and high-yield prediction markets without connecting a wallet first.
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-brand-primary/5 text-brand-primary">
              <LineChart className="w-5 h-5" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button 
              onClick={() => setActiveTab(ActiveTab.Markets)}
              className="px-4 py-2 rounded-xl bg-brand-primary/10 hover:bg-brand-primary/20 border border-brand-primary/25 text-brand-primary text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              Browse Markets
            </button>
            <button 
              onClick={() => setActiveTab(ActiveTab.Perp)}
              className="px-4 py-2 rounded-xl bg-brand-overlay-subtle hover:bg-brand-overlay-normal text-brand-text text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              View Orderbooks
            </button>
          </div>
        </div>

        <div className="bg-brand-surface border border-brand-border rounded-xl p-4 space-y-2">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-violet-400 uppercase tracking-widest font-bold">Community Rebate Protocol</span>
              <h3 className="font-display text-lg font-bold text-brand-text uppercase tracking-wider">Generate Referral Link</h3>
              <p className="text-xs text-gray-400">
                Earn real-time revenue share up to 40% on all referrals. Share your link and monitor analytics dynamically.
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-violet-500/5 text-violet-400">
              <UserPlus className="w-5 h-5" />
            </div>
          </div>
          
          <div className="flex items-center gap-2 bg-brand-bg border border-brand-border p-2 rounded-xl">
            <span className="text-[10px] font-mono text-gray-500 truncate flex-grow px-1">
              https://anonliquid.exchange/join/ANON_VIP_PRO
            </span>
            <button
              onClick={handleCopyCode}
              className="px-3 py-1 bg-brand-overlay-normal hover:bg-brand-overlay-active text-brand-text text-[10px] font-bold uppercase rounded-lg flex items-center gap-1 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3 h-3 text-brand-profit" /> : <Copy className="w-3 h-3" />}
              <span>{copiedLink ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="pt-4">
        <Footer setActiveTab={setActiveTab} setSubLegalTab={setSubLegalTab} />
      </div>

    </div>
  );
}

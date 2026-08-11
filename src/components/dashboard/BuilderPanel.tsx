/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Builder Panel - Unified Platform for custom exchange setups, branding, fee configurations, and SDK distributions.
 */

import React, { useState } from "react";
import { 
  Cpu, 
  Settings, 
  DollarSign, 
  Palette, 
  Code, 
  BarChart3, 
  Link2, 
  Copy, 
  Check, 
  ArrowUpRight, 
  CheckCircle2, 
  BookOpen,
  Info
} from "lucide-react";

interface BuilderPanelProps {
  walletConnected: boolean;
  balanceUSDC: number;
  onAddBalance: (amt: number) => void;
  onAddNotification: (title: string, desc: string, type: "info" | "success" | "warning" | "error") => void;
  onConnectWallet: () => void;
}

export default function BuilderPanel({
  walletConnected,
  balanceUSDC,
  onAddBalance,
  onAddNotification,
  onConnectWallet,
}: BuilderPanelProps) {
  // Brand Configuration State
  const [brandName, setBrandName] = useState("Alpha Terminal");
  const [brandColor, setBrandColor] = useState("#8b5cf6");
  const [customRpc, setCustomRpc] = useState("https://mainnet.aether.rpc");
  const [builderFee, setBuilderFee] = useState(0.05); // 0.05% default
  
  // Fee state
  const [unclaimedFees, setUnclaimedFees] = useState(384.50);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);

  // Client Analytics mock data
  const clientVolume = 769000;
  const activeClientsCount = 142;

  const handleWithdrawFees = () => {
    if (!walletConnected) {
      onConnectWallet();
      return;
    }

    if (unclaimedFees <= 0) {
      onAddNotification("Zero Fees Unclaimed", "You have no unclaimed builder fees to withdraw.", "warning");
      return;
    }

    setIsWithdrawing(true);
    setTimeout(() => {
      onAddBalance(unclaimedFees);
      onAddNotification("Builder Fees Settled", `Successfully claimed $${unclaimedFees.toFixed(2)} USDC in builder commission!`, "success");
      setUnclaimedFees(0);
      setIsWithdrawing(false);
    }, 1500);
  };

  const handleCopySdk = () => {
    const sdkCode = `import { AnonymousLiquidBuilderSDK } from "@anonymous-liquid/sdk";

const terminal = new AnonymousLiquidBuilderSDK({
  brandName: "${brandName}",
  themeColor: "${brandColor}",
  rpcUrl: "${customRpc}",
  builderFeeRate: ${builderFee}, // config shares
  onOrderFill: (trade) => {
    console.log("Builder trade settled:", trade);
  }
});

terminal.mount("#exchange-iframe-container");`;

    navigator.clipboard.writeText(sdkCode);
    setCopiedSdk(true);
    setTimeout(() => setCopiedSdk(false), 2000);
  };

  return (
    <div className="space-y-6 text-gray-200 animate-in fade-in duration-300" id="builder-panel-root">
      
      {/* Overview stats header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[9px] font-bold uppercase tracking-wider mb-2">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" /> Consensus SDK Protocol
          </div>
          <h1 className="font-display font-medium text-2xl text-brand-text tracking-tight uppercase">Platform Builder Center</h1>
          <p className="text-xs text-gray-400 mt-1">
            Build your own front-end terminal using Anonymous Liquid liquidity. Earn customizable trading fees directly to your address.
          </p>
        </div>

        {/* Live earning stats */}
        <div className="flex items-center gap-6 bg-brand-surface border border-brand-border p-4 rounded-2xl shrink-0">
          <div>
            <span className="text-[9px] text-gray-500 font-bold uppercase tracking-wider block">Unclaimed Builder Fees</span>
            <span className="text-sm font-bold text-brand-text font-mono">${unclaimedFees.toFixed(2)} USDC</span>
          </div>
          <button
            onClick={handleWithdrawFees}
            disabled={isWithdrawing || unclaimedFees === 0}
            className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
              unclaimedFees === 0 
                ? "bg-brand-overlay-normal text-gray-500 border border-brand-border cursor-not-allowed" 
                : "bg-indigo-600 hover:bg-indigo-500 text-brand-text font-black"
            }`}
          >
            {isWithdrawing ? "Settling..." : "Withdraw Fees"}
          </button>
        </div>
      </div>

      {/* Main configuration grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Branding and Fee Configs */}
        <div className="lg:col-span-1 space-y-5">
          <div className="glass-panel rounded-3xl p-6 border border-brand-border space-y-4">
            <h3 className="font-display font-bold text-brand-text text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-indigo-400" /> Branding & Styling
            </h3>

            <div className="space-y-3 pt-1">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-gray-500 uppercase block">Whitelabel Brand Name</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full bg-black/40 border border-brand-border focus:border-indigo-500 px-3 py-2 rounded-xl text-xs text-brand-text focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold text-gray-500 uppercase block">Theme Accent Hex Color</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="w-8 h-8 rounded border border-brand-border bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="w-full bg-black/40 border border-brand-border focus:border-indigo-500 px-3 py-2 rounded-xl text-xs text-brand-text focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold text-gray-500 uppercase block">Custom RPC Endpoint</label>
                <input
                  type="text"
                  value={customRpc}
                  onChange={(e) => setCustomRpc(e.target.value)}
                  className="w-full bg-black/40 border border-brand-border focus:border-indigo-500 px-3 py-2 rounded-xl text-xs text-brand-text focus:outline-none font-mono"
                />
              </div>
            </div>
          </div>

          {/* Builder Fee Config Box */}
          <div className="glass-panel rounded-3xl p-6 border border-brand-border space-y-4">
            <h3 className="font-display font-bold text-brand-text text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Settings className="w-4 h-4 text-indigo-400" /> Builder Fee Configuration
            </h3>

            <div className="space-y-3 pt-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-400">Match Fee Share:</span>
                <span className="font-bold text-brand-text font-mono">{builderFee.toFixed(2)}% fee rate</span>
              </div>
              <input
                type="range"
                min="0.00"
                max="1.00"
                step="0.01"
                value={builderFee}
                onChange={(e) => setBuilderFee(parseFloat(e.target.value))}
                className="w-full accent-indigo-500 bg-brand-overlay-normal cursor-pointer"
              />
              <p className="text-[10px] text-gray-500 leading-normal">
                This fee rate is applied to all trades processed through your white-label iframe, compound-settled to your address in real-time.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Code integration & Client stats */}
        <div className="lg:col-span-2 space-y-5">
          
          {/* SDK integration live viewer */}
          <div className="glass-panel rounded-3xl p-6 border border-brand-border bg-brand-surface space-y-4 relative overflow-hidden">
            <div className="flex justify-between items-center border-b border-brand-border pb-2.5">
              <h3 className="font-mono text-[10px] text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <Code className="w-4 h-4 text-indigo-400" /> Whitelabel Integration SDK
              </h3>
              <button
                onClick={handleCopySdk}
                className="p-1.5 rounded hover:bg-brand-overlay-normal text-gray-500 hover:text-brand-text cursor-pointer flex items-center gap-1 text-[10px] font-mono"
              >
                {copiedSdk ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Copied SDK Code
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Code
                  </>
                )}
              </button>
            </div>

            {/* Dynamic Code block */}
            <pre className="text-xs text-indigo-300 font-mono overflow-x-auto leading-relaxed whitespace-pre py-2 select-all">
{`import { AnonymousLiquidBuilderSDK } from "@anonymous-liquid/sdk";

const terminal = new AnonymousLiquidBuilderSDK({
  brandName: "${brandName}",
  themeColor: "${brandColor}",
  rpcUrl: "${customRpc}",
  builderFeeRate: ${builderFee.toFixed(2)}, // custom fee share
  onOrderFill: (trade) => {
    console.log("Builder trade settled:", trade);
  }
});

terminal.mount("#exchange-iframe-container");`}
            </pre>
          </div>

          {/* Client volume statistics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            <div className="bg-brand-surface border border-brand-border p-5 rounded-2xl space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Client Cumulative Volume</span>
              <span className="text-lg font-bold text-brand-text font-mono">${clientVolume.toLocaleString()} USDC</span>
              <span className="text-[10px] text-gray-500 font-mono block">+24.5% client volume today</span>
            </div>

            <div className="bg-brand-surface border border-brand-border p-5 rounded-2xl space-y-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Active Trader Addresses</span>
              <span className="text-lg font-bold text-brand-text font-mono">{activeClientsCount} connected</span>
              <span className="text-[10px] text-gray-500 font-mono block">Gasless matching throughput</span>
            </div>

          </div>

          {/* Integration instructions guides */}
          <div className="glass-panel rounded-3xl p-6 border border-brand-border space-y-4">
            <h3 className="font-display font-bold text-brand-text text-xs uppercase tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-indigo-400" /> Quick-Start Integration Guide
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <strong className="text-brand-text font-bold block">1. Set Up Branding</strong>
                <p className="text-[10px] text-gray-400 leading-normal">
                  Define your whitelabel name, theme accent color, and RPC endpoints.
                </p>
              </div>

              <div className="space-y-1">
                <strong className="text-brand-text font-bold block">2. Embed SDK</strong>
                <p className="text-[10px] text-gray-400 leading-normal">
                  Embed our lightweight JavaScript bundle into your host web app or dashboard.
                </p>
              </div>

              <div className="space-y-1">
                <strong className="text-brand-text font-bold block">3. Accumulate Fees</strong>
                <p className="text-[10px] text-gray-400 leading-normal">
                  Earn customizable transaction commission splits straight to your connected smart-wallet.
                </p>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* Info Warning notice */}
      <div className="p-4 bg-indigo-950/10 border border-indigo-950/30 rounded-2xl text-[10px] text-gray-500 leading-normal flex gap-3">
        <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
        <span>
          Anonymous Liquid Whitelabel Builder program matching fees are processed in decentralized smart pools. No setup fee is required. Standard solvency coverage applies.
        </span>
      </div>

    </div>
  );
}

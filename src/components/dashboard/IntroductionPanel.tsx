import React from "react";
import { 
  Zap, 
  ShieldCheck, 
  Layers, 
  TrendingUp, 
  Wallet, 
  ArrowRightLeft, 
  Lock, 
  Clock, 
  Cpu, 
  CheckCircle2, 
  HelpCircle, 
  Mail, 
  Sparkles,
  BarChart2,
  FileText
} from "lucide-react";
import { ActiveTab } from "../../types";

interface IntroductionPanelProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export default function IntroductionPanel({ setActiveTab }: IntroductionPanelProps) {
  const OFFICIAL_EMAIL = "hidedex.com@gmail.com";

  const coreFeatures = [
    {
      icon: <Zap className="w-6 h-6 text-cyan-400" />,
      title: "Gasless L1 Order Engine",
      desc: "Place, modify, or cancel limit and market orders with zero gas fees. Orders are cryptographically authenticated via EIP-712 standard wallet signatures.",
      tag: "Sub-Millisecond Execution"
    },
    {
      icon: <TrendingUp className="w-6 h-6 text-emerald-400" />,
      title: "High-Leverage Perpetuals & Spot Markets",
      desc: "Trade leading crypto assets (BTC, ETH, SOL, AVAX, SUI, LINK, XRP) with up to 50x cross/isolated leverage and deep institutional liquidity.",
      tag: "Up to 50x Leverage"
    },
    {
      icon: <Wallet className="w-6 h-6 text-violet-400" />,
      title: "Direct Web3 Wallet Bridge",
      desc: "Deposit, withdraw, and manage collateral seamlessly using MetaMask, Rabby, Coinbase Wallet, or Phantom with real wallet contract interactions.",
      tag: "Non-Custodial Architecture"
    },
    {
      icon: <ArrowRightLeft className="w-6 h-6 text-amber-400" />,
      title: "Spot ⇆ Perp Internal Clearing",
      desc: "Instantly reallocate capital between your Spot portfolio and Perpetual trading margins with 1-click zero-fee internal transfers.",
      tag: "Instant Liquidity Shift"
    },
    {
      icon: <ShieldCheck className="w-6 h-6 text-rose-400" />,
      title: "Advanced Risk & TP/SL Engine",
      desc: "Protect your balance with automated Take-Profit and Stop-Loss triggers, dynamic liquidation price indicators, and custom leverage sliders.",
      tag: "Automated Position Protection"
    },
    {
      icon: <Lock className="w-6 h-6 text-indigo-400" />,
      title: "TrustShield Privacy Execution",
      desc: "Toggle between Standard, Private, and Anonymous execution modes for enhanced on-chain privacy and tailored terminal layouts.",
      tag: "Enterprise Privacy"
    }
  ];

  const workflowSteps = [
    {
      step: "01",
      title: "Connect Your Web3 Wallet",
      desc: "Click 'Connect Wallet' in the top right navbar. Choose your preferred wallet provider (MetaMask, Rabby, Coinbase, etc.)."
    },
    {
      step: "02",
      title: "Activate Session Key",
      desc: "Initialize your gasless trading session on HideDex Protocol. This allows smooth order submission without signature prompts on every trade."
    },
    {
      step: "03",
      title: "Deposit Collateral",
      desc: "Navigate to 'Account & Portfolio' or click 'Deposit'. Send USDC or ETH directly to your non-custodial clearing account."
    },
    {
      step: "04",
      title: "Execute Derivatives & Spot Trades",
      desc: "Open the Trading Console (Trade), select your ticker, adjust leverage, set TP/SL targets, and enter Long or Short positions."
    },
    {
      step: "05",
      title: "Monitor Real-Time Portfolio",
      desc: "Track live PnL, margin utilization, open orders, and funding history with millisecond WebSocket updates."
    },
    {
      step: "06",
      title: "Withdraw & Settle Collateral",
      desc: "Withdraw funds directly back to your external Web3 wallet address at any time with 100% non-custodial guarantee."
    }
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 animate-in fade-in duration-200">
      {/* HERO BANNER */}
      <div className="relative rounded-3xl bg-gradient-to-br from-violet-950/60 via-brand-surface to-slate-950/80 border border-violet-500/20 p-8 md:p-12 overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/30 px-3.5 py-1 rounded-full text-xs font-mono font-bold text-violet-300 uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            Official Platform Overview
          </div>

          <h1 className="font-display font-black text-3xl md:text-5xl text-brand-text tracking-tight uppercase leading-tight">
            HideDex Protocol
          </h1>

          <p className="text-sm md:text-base text-brand-muted leading-relaxed font-sans">
            Welcome to <strong className="text-brand-text font-bold">HideDex</strong> — an enterprise-grade, high-throughput decentralized derivatives and spot trading infrastructure on <strong className="text-violet-400">hidedex.com</strong>. Built for sub-millisecond order execution, zero gas friction, and absolute capital efficiency.
          </p>

          <div className="pt-2 flex flex-wrap gap-4">
            <button
              onClick={() => setActiveTab(ActiveTab.Perp)}
              className="px-6 py-3.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-brand-text font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
            >
              <BarChart2 className="w-4 h-4" />
              Launch Trading Terminal
            </button>
            <button
              onClick={() => setActiveTab(ActiveTab.Support)}
              className="px-6 py-3.5 bg-brand-surface border border-brand-border hover:border-violet-500/40 text-brand-text font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-2 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-violet-400" />
              Support & Desk
            </button>
          </div>
        </div>
      </div>

      {/* CORE PLATFORM FEATURES GRID */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-brand-border/40 pb-3">
          <div>
            <h2 className="font-display font-bold text-xl text-brand-text uppercase tracking-wider">
              Platform Features & Highlights
            </h2>
            <p className="text-xs text-brand-muted mt-0.5">
              Architectural advantages engineered for high-frequency algorithmic and manual trading.
            </p>
          </div>
          <span className="text-xs font-mono text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-full font-bold">
            6 Core Systems
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {coreFeatures.map((feat, idx) => (
            <div 
              key={idx} 
              className="glass-panel rounded-2xl p-6 border border-brand-border hover:border-violet-500/30 transition-all space-y-4 flex flex-col justify-between group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-3 bg-brand-surface border border-brand-border/60 rounded-xl group-hover:scale-105 transition-transform">
                    {feat.icon}
                  </div>
                  <span className="text-[10px] font-mono font-bold text-brand-muted bg-brand-surface border border-brand-border px-2.5 py-1 rounded-md">
                    {feat.tag}
                  </span>
                </div>
                <h3 className="font-bold text-base text-brand-text group-hover:text-violet-300 transition-colors">
                  {feat.title}
                </h3>
                <p className="text-xs text-brand-muted leading-relaxed">
                  {feat.desc}
                </p>
              </div>

              <div className="pt-2 border-t border-brand-border/30 flex items-center justify-between text-[10px] font-mono text-emerald-400">
                <span className="flex items-center gap-1 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> 100% Operational
                </span>
                <span className="text-gray-500">Sub-Tick Engine</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* STEP-BY-STEP OPERATING GUIDE (KYA KARNA HAI) */}
      <div className="glass-panel rounded-3xl p-8 border border-brand-border space-y-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-violet-400 uppercase tracking-widest">
            <FileText className="w-4 h-4" /> User Operating Guide
          </div>
          <h2 className="font-display font-extrabold text-2xl text-brand-text uppercase tracking-wider">
            How To Use HideDex (Step-by-Step)
          </h2>
          <p className="text-xs text-brand-muted">
            Follow this simple walkthrough to get started with gasless trading and collateral management.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {workflowSteps.map((item, idx) => (
            <div key={idx} className="bg-brand-surface border border-brand-border/60 rounded-2xl p-5 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-mono font-black text-2xl text-violet-400/40">
                  {item.step}
                </span>
                <span className="w-2 h-2 rounded-full bg-violet-400" />
              </div>
              <h3 className="font-bold text-sm text-brand-text">
                {item.title}
              </h3>
              <p className="text-xs text-brand-muted leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* OFFICIAL SUPPORT CONTACT BANNER */}
      <div className="bg-gradient-to-r from-violet-950/40 via-brand-surface to-indigo-950/40 border border-violet-500/30 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-violet-500/10 border border-violet-500/30 rounded-2xl text-violet-400 flex-shrink-0">
            <Mail className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display font-bold text-lg text-brand-text uppercase tracking-wider">
              Need Direct Technical Operations Support?
            </h3>
            <p className="text-xs text-brand-muted leading-relaxed">
              Our support desk is directly linked to <span className="text-violet-300 font-mono font-bold">{OFFICIAL_EMAIL}</span>. Send your inquiry with optional image attachments directly via Gmail.
            </p>
          </div>
        </div>

        <button
          onClick={() => setActiveTab(ActiveTab.Support)}
          className="px-6 py-3.5 bg-violet-600 hover:bg-violet-500 text-brand-text font-bold text-xs uppercase tracking-wider rounded-xl transition-all whitespace-nowrap cursor-pointer flex-shrink-0"
        >
          Open Support Desk
        </button>
      </div>
    </div>
  );
}

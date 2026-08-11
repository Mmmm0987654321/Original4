/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Analytics Panel - Unified Platform & Personal Trading Analytics Dashboard
 */

import React, { useState } from "react";
import { 
  BarChart4, 
  LineChart, 
  TrendingUp, 
  DollarSign, 
  Activity, 
  Cpu, 
  UserPlus, 
  Percent, 
  Calendar,
  Zap,
  Info,
  TrendingDown,
  Clock,
  ArrowUpRight,
  Award
} from "lucide-react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell 
} from "recharts";

interface AnalyticsPanelProps {
  walletConnected: boolean;
  walletAddress: string;
}

import { useTrustShield } from "../../lib/TrustShieldManager";
import { TrustShieldValue } from "../common/TrustShieldValue";

const PERFORMANCE_DATA = [
  { date: "06/29", personalPnl: 150, volume: 15000, referralRebates: 12, builderRev: 45 },
  { date: "06/30", personalPnl: 320, volume: 22000, referralRebates: 18, builderRev: 55 },
  { date: "07/01", personalPnl: -80, volume: 18000, referralRebates: 14, builderRev: 38 },
  { date: "07/02", personalPnl: 540, volume: 35000, referralRebates: 29, builderRev: 92 },
  { date: "07/03", personalPnl: 210, volume: 29000, referralRebates: 22, builderRev: 78 },
  { date: "07/04", personalPnl: 890, volume: 54000, referralRebates: 41, builderRev: 145 },
  { date: "07/05", personalPnl: 1250, volume: 68000, referralRebates: 55, builderRev: 198 },
];

const PREDICTION_STATS = [
  { name: "Crypto Bets", value: 45, color: "#06b6d4" },
  { name: "Politics Bets", value: 25, color: "#6366f1" },
  { name: "Macro Bets", value: 15, color: "#a855f7" },
  { name: "Sports Bets", value: 15, color: "#f59e0b" },
];

const FUNDING_DATA = [
  { hour: "00:00", solRate: 0.012, btcRate: 0.008, ethRate: 0.011 },
  { hour: "04:00", solRate: 0.015, btcRate: 0.009, ethRate: 0.012 },
  { hour: "08:00", solRate: 0.011, btcRate: 0.007, ethRate: 0.010 },
  { hour: "12:00", solRate: 0.024, btcRate: 0.015, ethRate: 0.018 },
  { hour: "16:00", solRate: 0.018, btcRate: 0.011, ethRate: 0.014 },
  { hour: "20:00", solRate: 0.014, btcRate: 0.008, ethRate: 0.012 },
];

export default function AnalyticsPanel({ walletConnected, walletAddress }: AnalyticsPanelProps) {
  const { isFieldHidden } = useTrustShield();
  const [activeSegment, setActiveSegment] = useState<"TRADING" | "FUNDING" | "PLATFORM" | "PREDICTIONS">("TRADING");

  const personalWinRate = 68.4;
  const avgProfit = 145.20;
  const avgLoss = -52.40;
  const riskScore = 4.2; // low risk score

  return (
    <div className="space-y-6 text-gray-200 animate-in fade-in duration-300" id="analytics-panel-root">
      
      {/* Title Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[9px] font-bold uppercase tracking-wider mb-2">
            <BarChart4 className="w-3.5 h-3.5 text-cyan-400" /> Statistical Telemetry
          </div>
          <h1 className="font-display font-medium text-2xl text-brand-text tracking-tight uppercase">Analytics & Performance</h1>
          <p className="text-xs text-gray-400 mt-1">
            Auditable tracking of trade execution rates, funding indices, and referral rebating metrics.
          </p>
        </div>

        {/* View selection tabs */}
        <div className="flex items-center bg-black/40 p-1 rounded-2xl border border-brand-border">
          {(["TRADING", "FUNDING", "PLATFORM", "PREDICTIONS"] as const).map((seg) => (
            <button
              key={seg}
              onClick={() => setActiveSegment(seg)}
              className={`px-4 py-2 rounded-xl text-[10px] font-mono font-black tracking-wider transition-all cursor-pointer ${
                activeSegment === seg 
                  ? "bg-cyan-600 text-brand-text shadow-md shadow-cyan-500/10" 
                  : "text-gray-400 hover:text-brand-text"
              }`}
            >
              {seg}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Empty State */}
      <div className="flex flex-col items-center justify-center py-20 bg-brand-surface border border-brand-border rounded-3xl text-center shadow-lg">
        <BarChart4 className="w-10 h-10 text-gray-600 mb-3" />
        <p className="text-sm font-mono font-medium text-gray-400">No analytics data available</p>
      </div>

    </div>
  );
}

// Dummy shield alert icon
function ShieldAlert(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 9.7a1 1 0 0 1-.68 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 .76-.97l8-2a1 1 0 0 1 .48 0l8 2A1 1 0 0 1 20 6z" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}

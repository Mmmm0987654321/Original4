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
import { useTrustShield } from "../../lib/TrustShieldManager";

interface AnalyticsPanelProps {
  walletConnected: boolean;
  walletAddress: string;
}

export default function AnalyticsPanel({ walletConnected, walletAddress }: AnalyticsPanelProps) {
  const [activeSegment, setActiveSegment] = useState<"TRADING" | "FUNDING" | "PLATFORM" | "PREDICTIONS">("TRADING");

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

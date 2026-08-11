/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { 
  Shield, 
  Users, 
  Wallet, 
  TrendingUp, 
  Award, 
  Activity, 
  AlertTriangle, 
  MessageSquare, 
  Settings, 
  Search, 
  Filter, 
  RefreshCw, 
  Power, 
  Play, 
  Plus, 
  Trash2, 
  Check, 
  Info,
  Layers,
  Sparkles,
  Database,
  Lock,
  ArrowUpRight,
  UserCheck
} from "lucide-react";
import { AdminActivityLog, AdminErrorLog, SystemAnnouncement } from "../../types";

interface AdminDashboardProps {
  activityLogs: AdminActivityLog[];
  errorLogs: AdminErrorLog[];
  announcements: SystemAnnouncement[];
  maintenanceMode: boolean;
  onToggleMaintenance: () => void;
  onAddAnnouncement: (msg: string, severity: "info" | "warning" | "success") => void;
  onToggleAnnouncement: (id: string) => void;
  onDeleteAnnouncement: (id: string) => void;
  onSimulateActivity: () => void;
  onSimulateError: () => void;
  onClearLogs: () => void;
}

export default function AdminDashboard({
  activityLogs,
  errorLogs,
  announcements,
  maintenanceMode,
  onToggleMaintenance,
  onAddAnnouncement,
  onToggleAnnouncement,
  onDeleteAnnouncement,
  onSimulateActivity,
  onSimulateError,
  onClearLogs,
}: AdminDashboardProps) {
  const [activeSubTab, setActiveSubTab] = useState<"OVERVIEW" | "ANALYTICS" | "LOGS" | "ANNOUNCEMENTS">("OVERVIEW");
  const [logFilter, setLogFilter] = useState<"ALL" | "SUCCESS" | "WARNING" | "FAILED">("ALL");
  const [errorSeverityFilter, setErrorSeverityFilter] = useState<"ALL" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [newAnnouncementMsg, setNewAnnouncementMsg] = useState("");
  const [newAnnouncementSeverity, setNewAnnouncementSeverity] = useState<"info" | "warning" | "success">("info");

  // Chart hover state
  const [revenueHoveredIndex, setRevenueHoveredIndex] = useState<number | null>(null);
  const [volumeHoveredIndex, setVolumeHoveredIndex] = useState<number | null>(null);

  // Revenue chart dataset (Last 7 Days)
  const revenueData = [
    { day: "Mon", builder: 14200, protocol: 35500, referrals: 9200 },
    { day: "Tue", builder: 18500, protocol: 42000, referrals: 11400 },
    { day: "Wed", builder: 16900, protocol: 39800, referrals: 10100 },
    { day: "Thu", builder: 22100, protocol: 51200, referrals: 14500 },
    { day: "Fri", builder: 25400, protocol: 59000, referrals: 16800 },
    { day: "Sat", builder: 21300, protocol: 48000, referrals: 13200 },
    { day: "Sun", builder: 24200, protocol: 55400, referrals: 15900 },
  ];

  // Volume chart dataset (BTC, ETH, SOL breakdown)
  const volumeData = [
    { label: "BTC/USDC", value: 142500000, pct: 50, color: "from-amber-500 to-amber-600" },
    { label: "ETH/USDC", value: 92800000, pct: 32.6, color: "from-indigo-500 to-indigo-600" },
    { label: "SOL/USDC", value: 49292031, pct: 17.4, color: "from-purple-500 to-purple-600" },
  ];

  // Wallet Connection Statistics dataset
  const walletStats = [
    { name: "MetaMask", count: 2476, percent: 55, color: "bg-amber-500" },
    { name: "Phantom", count: 1215, percent: 27, color: "bg-purple-500" },
    { name: "WalletConnect", count: 811, percent: 18, color: "bg-blue-500" },
  ];

  // Top Traders dataset
  const topTraders = [
    { address: "0x7a25...b27e", volume: "$41.2M", trades: 1420, pnl: "+$892,100", rank: 1 },
    { address: "0x8922...c101", volume: "$28.5M", trades: 984, pnl: "+$542,400", rank: 2 },
    { address: "0x3f1c...8aa2", volume: "$22.1M", trades: 1102, pnl: "-$141,200", rank: 3 },
    { address: "0xf291...33cd", volume: "$18.9M", trades: 651, pnl: "+$294,000", rank: 4 },
  ];

  // Filtered activity logs
  const filteredActivities = useMemo(() => {
    return activityLogs.filter((log) => {
      const matchesFilter = logFilter === "ALL" || log.status === logFilter;
      const matchesSearch = 
        log.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.details.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [activityLogs, logFilter, searchQuery]);

  // Filtered error logs
  const filteredErrors = useMemo(() => {
    return errorLogs.filter((err) => {
      const matchesFilter = errorSeverityFilter === "ALL" || err.severity === errorSeverityFilter;
      const matchesSearch = 
        err.error.toLowerCase().includes(searchQuery.toLowerCase()) ||
        err.source.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [errorLogs, errorSeverityFilter, searchQuery]);

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnnouncementMsg.trim()) return;
    onAddAnnouncement(newAnnouncementMsg, newAnnouncementSeverity);
    setNewAnnouncementMsg("");
    // Live notification for action
  };

  return (
    <div className="space-y-6" id="admin-management-system">
      {/* Admin Panel Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-r from-violet-950/20 to-indigo-950/20 p-6 md:p-8">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-[10px] font-mono font-bold uppercase tracking-widest text-violet-300">
              <Shield className="w-3.5 h-3.5 text-violet-400 animate-pulse" />
              L1 Administrator Node Live
            </div>
            <h2 className="text-2xl md:text-3xl font-display font-extrabold text-brand-text tracking-tight">
              Anonymous Liquid L1 Node Dashboard
            </h2>
            <p className="text-sm text-gray-400 max-w-2xl leading-relaxed">
              Verify platform core services, audit real-time gasless signatures, configure smart contract parameters, manage system announcements, and inspect protocol activity logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={onSimulateActivity}
              className="px-4 py-2 bg-brand-overlay-normal hover:bg-brand-overlay-normal border border-brand-border hover:border-brand-border rounded-xl text-xs font-semibold text-gray-300 hover:text-brand-text transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-violet-400" />
              Trigger Activity
            </button>
            <button
              onClick={onSimulateError}
              className="px-4 py-2 bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/10 hover:border-rose-500/25 rounded-xl text-xs font-semibold text-rose-400 hover:text-rose-300 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Simulate Error
            </button>
          </div>
        </div>
      </div>

      {/* Admin Tab Navigational Rail */}
      <div className="flex bg-brand-overlay-subtle p-1 rounded-2xl border border-brand-border self-start max-w-lg">
        <button
          onClick={() => setActiveSubTab("OVERVIEW")}
          className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeSubTab === "OVERVIEW"
              ? "bg-violet-600 text-white-absolute shadow-lg shadow-violet-500/10"
              : "text-gray-400 hover:text-white-absolute hover:bg-brand-overlay-subtle"
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          Overview
        </button>
        <button
          onClick={() => setActiveSubTab("ANALYTICS")}
          className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeSubTab === "ANALYTICS"
              ? "bg-violet-600 text-white-absolute shadow-lg shadow-violet-500/10"
              : "text-gray-400 hover:text-white-absolute hover:bg-brand-overlay-subtle"
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          Analytics
        </button>
        <button
          onClick={() => setActiveSubTab("LOGS")}
          className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeSubTab === "LOGS"
              ? "bg-violet-600 text-white-absolute shadow-lg shadow-violet-500/10"
              : "text-gray-400 hover:text-white-absolute hover:bg-brand-overlay-subtle"
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Logs ({activityLogs.length + errorLogs.length})
        </button>
        <button
          onClick={() => setActiveSubTab("ANNOUNCEMENTS")}
          className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeSubTab === "ANNOUNCEMENTS"
              ? "bg-violet-600 text-white-absolute shadow-lg shadow-violet-500/10"
              : "text-gray-400 hover:text-white-absolute hover:bg-brand-overlay-subtle"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Announcements
        </button>
      </div>

      {/* OVERVIEW TAB */}
      {activeSubTab === "OVERVIEW" && (
        <div className="space-y-6">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Users */}
            <div className="glass-panel rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Total Users</span>
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                </div>
              </div>
              <div>
                <div className="text-xl md:text-2xl font-mono font-bold text-brand-text">12,842</div>
                <div className="text-[10px] text-emerald-400 flex items-center gap-1 mt-1 font-semibold">
                  <span className="text-xs">↑</span> +12.4% vs last week
                </div>
              </div>
            </div>

            {/* Connected Wallets */}
            <div className="glass-panel rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Connected Wallets</span>
                <div className="w-7 h-7 rounded-lg bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20">
                  <Wallet className="w-3.5 h-3.5 text-indigo-400" />
                </div>
              </div>
              <div>
                <div className="text-xl md:text-2xl font-mono font-bold text-brand-text">4,502</div>
                <div className="text-[10px] text-indigo-400 flex items-center gap-1 mt-1 font-semibold">
                  <span className="text-xs">↑</span> +8.1% active Web3 sessions
                </div>
              </div>
            </div>

            {/* Daily Active Users */}
            <div className="glass-panel rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Daily Active Users</span>
                <div className="w-7 h-7 rounded-lg bg-violet-500/10 flex items-center justify-center border border-violet-500/20">
                  <Activity className="w-3.5 h-3.5 text-violet-400" />
                </div>
              </div>
              <div>
                <div className="text-xl md:text-2xl font-mono font-bold text-brand-text">1,894</div>
                <div className="text-[10px] text-violet-400 flex items-center gap-1 mt-1 font-semibold">
                  <span className="text-xs">↑</span> +14.2% daily signature rate
                </div>
              </div>
            </div>

            {/* Total Trading Volume */}
            <div className="glass-panel rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Total Trading Volume</span>
                <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                </div>
              </div>
              <div>
                <div className="text-xl md:text-2xl font-mono font-bold text-brand-text">$284.5M</div>
                <div className="text-[10px] text-amber-400 flex items-center gap-1 mt-1 font-semibold">
                  <span className="text-xs">↑</span> +21.5% L1 settlement density
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* System Controls & Maintenance Mode Toggle */}
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                <Settings className="w-4 h-4 text-violet-400" />
                L1 Node Controls
              </h3>

              <div className="bg-brand-surface/60 border border-brand-border p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-brand-text">Maintenance Mode Lockdown</h4>
                    <p className="text-[10px] text-gray-400 mt-1 max-w-[200px]">
                      Stops order placement and display security restrictions on the core frontend interface.
                    </p>
                  </div>
                  <button
                    onClick={onToggleMaintenance}
                    className={`relative w-12 h-6.5 rounded-full transition-colors flex items-center p-1 cursor-pointer ${
                      maintenanceMode ? "bg-rose-500" : "bg-brand-overlay-active"
                    }`}
                  >
                    <div
                      className={`w-4.5 h-4.5 rounded-full bg-white shadow-md transform transition-transform ${
                        maintenanceMode ? "translate-x-5.5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
                {maintenanceMode && (
                  <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-400 font-semibold flex items-start gap-1.5 animate-in fade-in duration-150">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>PLATFORM LOCKED: Traders will view a Maintenance banner, and trading functions are locked.</span>
                  </div>
                )}
              </div>

              {/* System Health Status Metrics */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-bold text-gray-500 tracking-wider uppercase">System Health Checklist</h4>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex justify-between items-center bg-brand-overlay-subtle p-2.5 rounded-lg border border-brand-border">
                    <span className="text-gray-400">REST API Gateway:</span>
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      14ms (Healthy)
                    </span>
                  </div>
                  <div className="flex justify-between items-center bg-brand-overlay-subtle p-2.5 rounded-lg border border-brand-border">
                    <span className="text-gray-400">Anonymous Liquid L1 Socket:</span>
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Connected (Synced)
                    </span>
                  </div>
                  <div className="flex justify-between items-center bg-brand-overlay-subtle p-2.5 rounded-lg border border-brand-border">
                    <span className="text-gray-400">Gasless Delegate Node:</span>
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Active (0x3C44)
                    </span>
                  </div>
                  <div className="flex justify-between items-center bg-brand-overlay-subtle p-2.5 rounded-lg border border-brand-border">
                    <span className="text-gray-400">Uptime Metric:</span>
                    <span className="text-brand-text font-bold">99.98% (30d)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Top Traders Table */}
            <div className="glass-panel rounded-2xl p-5 lg:col-span-2 space-y-4">
              <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                <Award className="w-4 h-4 text-violet-400" />
                Top Trading Signatures
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="text-[10px] font-bold text-gray-500 uppercase border-b border-brand-border pb-2">
                      <th className="py-2.5">Rank</th>
                      <th className="py-2.5">Wallet Signature</th>
                      <th className="py-2.5">30d Volume</th>
                      <th className="py-2.5">Trade Count</th>
                      <th className="py-2.5 text-right">Realized PNL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/3 text-gray-300">
                    {topTraders.map((tr) => (
                      <tr key={tr.rank} className="hover:bg-brand-overlay-subtle transition-colors">
                        <td className="py-3">
                          <span className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-400 font-bold text-[10px]">
                            #{tr.rank}
                          </span>
                        </td>
                        <td className="py-3 font-semibold text-brand-text">{tr.address}</td>
                        <td className="py-3 text-gray-400">{tr.volume}</td>
                        <td className="py-3">{tr.trades}</td>
                        <td className={`py-3 text-right font-bold ${tr.pnl.startsWith("+") ? "text-emerald-400" : "text-rose-400"}`}>
                          {tr.pnl}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ANALYTICS TAB */}
      {activeSubTab === "ANALYTICS" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* 1. INTERACTIVE REVENUE AREA GRAPH */}
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider">Protocol Revenue Analytics</h3>
                <p className="text-[11px] text-gray-400 mt-1">Daily accrued Builder fee shares vs General protocol fees (last 7 days).</p>
              </div>

              {/* Chart visualization */}
              <div className="h-56 flex flex-col justify-between pt-4 relative">
                {/* Y Axis indicators */}
                <div className="absolute left-0 right-0 h-full flex flex-col justify-between text-[9px] font-mono text-gray-500 pointer-events-none">
                  <div className="border-b border-brand-border pb-1">Max: $60k</div>
                  <div className="border-b border-brand-border pb-1">$45k</div>
                  <div className="border-b border-brand-border pb-1">$30k</div>
                  <div className="border-b border-brand-border pb-1">$15k</div>
                  <div className="pt-1">0</div>
                </div>

                {/* SVG Visual Bars Area Graph representation */}
                <div className="flex-1 flex items-end justify-between px-8 z-10 h-40">
                  {revenueData.map((d, i) => {
                    const protocolHeight = (d.protocol / 60000) * 100;
                    const builderHeight = (d.builder / 60000) * 100;
                    const isHovered = revenueHoveredIndex === i;

                    return (
                      <div 
                        key={d.day} 
                        className="flex-1 flex flex-col items-center justify-end group cursor-pointer h-full px-1"
                        onMouseEnter={() => setRevenueHoveredIndex(i)}
                        onMouseLeave={() => setRevenueHoveredIndex(null)}
                      >
                        {/* Interactive Tooltip popup */}
                        {isHovered && (
                          <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-brand-bg border border-violet-500/30 rounded-xl p-3 shadow-xl z-20 text-left font-mono text-[10px] space-y-1 animate-in scale-in duration-100 min-w-[150px]">
                            <div className="font-bold text-brand-text text-xs border-b border-brand-border pb-1 mb-1">{d.day} Report</div>
                            <div className="flex justify-between">
                              <span className="text-gray-400">Protocol Fee:</span>
                              <span className="text-brand-text font-bold">${d.protocol.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-violet-400">Builder Fee:</span>
                              <span className="text-violet-300 font-bold">${d.builder.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-emerald-400">Referrals:</span>
                              <span className="text-emerald-300 font-bold">${d.referrals.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between border-t border-brand-border pt-1 mt-1 font-bold">
                              <span>Total Rev:</span>
                              <span className="text-brand-text">${(d.protocol + d.builder).toLocaleString()}</span>
                            </div>
                          </div>
                        )}

                        {/* Stacked visualization bars */}
                        <div className="w-6.5 bg-brand-overlay-subtle rounded-t-md overflow-hidden relative flex flex-col justify-end h-full group-hover:bg-brand-overlay-normal transition-all">
                          {/* Protocol Fee block */}
                          <div 
                            style={{ height: `${protocolHeight}%` }} 
                            className="w-full bg-gradient-to-t from-violet-600/60 to-violet-500 rounded-t-sm transition-all"
                          />
                          {/* Builder Fee block overlaid */}
                          <div 
                            style={{ height: `${builderHeight}%` }} 
                            className="w-full bg-gradient-to-t from-emerald-600/50 to-emerald-400 rounded-t-sm absolute bottom-0 transition-all border-t border-brand-border"
                          />
                        </div>

                        {/* X Axis Label */}
                        <span className="text-[10px] text-gray-500 mt-2 font-semibold group-hover:text-brand-text transition-colors">{d.day}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Chart Legend */}
              <div className="flex justify-center gap-6 text-[10px] font-mono pt-2 border-t border-brand-border">
                <span className="flex items-center gap-1.5 text-violet-400">
                  <span className="w-2.5 h-2.5 bg-violet-500 rounded-full" />
                  Protocol Fees (Total: $310.9k)
                </span>
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full" />
                  Builder Commissions (Total: $142.5k)
                </span>
              </div>
            </div>

            {/* 2. VOLUME GRAPH BREAKDOWN */}
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider">Trading Volume Breakdown</h3>
                <p className="text-[11px] text-gray-400 mt-1">Percentage split of trading volume by core perpetual order pairs.</p>
              </div>

              <div className="space-y-4 pt-2">
                {volumeData.map((d, idx) => (
                  <div key={d.label} className="space-y-1">
                    <div className="flex justify-between items-center text-xs font-mono">
                      <span className="text-brand-text font-semibold flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 bg-gradient-to-r ${d.color} rounded-md`} />
                        {d.label}
                      </span>
                      <span className="text-gray-400">
                        ${(d.value / 1000000).toFixed(1)}M <span className="text-gray-500 ml-1">({d.pct}%)</span>
                      </span>
                    </div>

                    {/* Progress tracking line */}
                    <div className="h-2 w-full bg-brand-overlay-subtle rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${d.pct}%` }}
                        className={`h-full bg-gradient-to-r ${d.color} rounded-full`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Wallet Connection Distribution Doughnut Alternative block */}
              <div className="border-t border-brand-border pt-4 space-y-3">
                <h4 className="text-[10px] font-bold text-gray-500 tracking-wider uppercase">Wallet Signatures Verified</h4>
                <div className="grid grid-cols-3 gap-3">
                  {walletStats.map((w) => (
                    <div key={w.name} className="bg-brand-surface/60 border border-brand-border p-2.5 rounded-xl space-y-1">
                      <span className="text-[9px] text-gray-400 block font-mono font-bold uppercase">{w.name}</span>
                      <span className="text-sm font-mono font-extrabold text-brand-text">{w.count}</span>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className={`w-1.5 h-1.5 rounded-full ${w.color}`} />
                        <span className="text-[9px] font-mono text-gray-500">{w.percent}% share</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Core System Performance & Analytics parameters */}
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
              <Database className="w-4 h-4 text-violet-400" />
              L1 Ledger Signature Synchronization
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
              <div className="bg-brand-overlay-subtle p-3.5 rounded-xl border border-brand-border space-y-1">
                <span className="text-gray-400 text-[10px] block">LEDGER SYNC DELAY</span>
                <span className="text-sm font-bold text-brand-text">0.02 Seconds</span>
              </div>
              <div className="bg-brand-overlay-subtle p-3.5 rounded-xl border border-brand-border space-y-1">
                <span className="text-gray-400 text-[10px] block">TOTAL SIGNED SLOTS</span>
                <span className="text-sm font-bold text-brand-text">42,910,230</span>
              </div>
              <div className="bg-brand-overlay-subtle p-3.5 rounded-xl border border-brand-border space-y-1">
                <span className="text-gray-400 text-[10px] block">ERRORS RECORDED</span>
                <span className="text-sm font-bold text-rose-400">{errorLogs.length} Alerts</span>
              </div>
              <div className="bg-brand-overlay-subtle p-3.5 rounded-xl border border-brand-border space-y-1">
                <span className="text-gray-400 text-[10px] block">COGNITIVE LATENCY</span>
                <span className="text-sm font-bold text-emerald-400">14 ms (Direct L1)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LOGS TAB */}
      {activeSubTab === "LOGS" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Search and Filters */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Search Log Input */}
              <div className="relative max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search logs details..."
                  className="bg-brand-overlay-subtle border border-brand-border focus:border-violet-500 pl-9 pr-4 py-2 rounded-xl text-xs text-brand-text focus:outline-none w-64"
                />
              </div>

              {/* Activity filter select */}
              <div className="flex bg-brand-overlay-subtle rounded-xl p-0.5 border border-brand-border text-[10px] font-bold">
                {(["ALL", "SUCCESS", "WARNING", "FAILED"] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setLogFilter(filter)}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                      logFilter === filter ? "bg-brand-overlay-normal text-brand-text" : "text-gray-400 hover:text-brand-text"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              {/* Error filter select */}
              <div className="flex bg-brand-overlay-subtle rounded-xl p-0.5 border border-brand-border text-[10px] font-bold">
                {(["ALL", "LOW", "MEDIUM", "HIGH", "CRITICAL"] as const).map((severity) => (
                  <button
                    key={severity}
                    onClick={() => setErrorSeverityFilter(severity)}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                      errorSeverityFilter === severity ? "bg-brand-overlay-normal text-brand-text animate-pulse" : "text-gray-400 hover:text-brand-text"
                    }`}
                  >
                    {severity}
                  </button>
                ))}
              </div>
            </div>

            {/* Clear database action */}
            <button
              onClick={onClearLogs}
              className="px-4 py-2 rounded-xl bg-brand-overlay-normal hover:bg-brand-overlay-normal border border-brand-border text-xs font-bold text-gray-400 hover:text-brand-text flex items-center gap-1.5 cursor-pointer self-start"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              Clear Audit Log Ledger
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            
            {/* Left: User Activity Audit Trail */}
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-violet-400" />
                Web3 User Activity Logs ({filteredActivities.length})
              </h3>

              <div className="overflow-y-auto max-h-[400px] space-y-2 pr-1">
                {filteredActivities.length === 0 ? (
                  <div className="text-center py-12 text-gray-500 font-mono text-xs">
                    No matching Web3 user activity logs.
                  </div>
                ) : (
                  filteredActivities.map((log) => (
                    <div 
                      key={log.id} 
                      className="bg-brand-surface/40 border border-brand-border p-3 rounded-xl space-y-1.5 text-[11px] font-mono hover:border-brand-border transition-colors"
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-brand-text font-bold">{log.action}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                          log.status === "SUCCESS" ? "bg-emerald-500/10 text-emerald-400" :
                          log.status === "WARNING" ? "bg-yellow-500/10 text-yellow-400" : "bg-rose-500/10 text-rose-400"
                        }`}>
                          {log.status}
                        </span>
                      </div>
                      <p className="text-gray-400 leading-normal">{log.details}</p>
                      <div className="flex justify-between text-[9px] text-gray-500 pt-1.5 border-t border-white/2">
                        <span>Sig: {log.address.slice(0, 10)}...{log.address.slice(-6)}</span>
                        <span>{log.timestamp}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Right: Security & Error logs */}
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                Critical Security & Error Logs ({filteredErrors.length})
              </h3>

              <div className="overflow-y-auto max-h-[400px] space-y-2 pr-1">
                {filteredErrors.length === 0 ? (
                  <div className="text-center py-12 text-gray-500 font-mono text-xs">
                    No matching critical system errors. Perfect ledger health.
                  </div>
                ) : (
                  filteredErrors.map((err) => (
                    <div 
                      key={err.id} 
                      className="bg-rose-500/3 border border-rose-500/10 p-3 rounded-xl space-y-1.5 text-[11px] font-mono hover:border-rose-500/20 transition-colors animate-in slide-in-from-right-1 duration-100"
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-rose-400 font-bold">{err.source}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-rose-500/10 ${
                          err.severity === "CRITICAL" ? "text-red-400 animate-pulse bg-red-500/20" :
                          err.severity === "HIGH" ? "text-rose-400" :
                          err.severity === "MEDIUM" ? "text-yellow-400" : "text-gray-400"
                        }`}>
                          {err.severity}
                        </span>
                      </div>
                      <p className="text-gray-300 leading-normal">{err.error}</p>
                      <div className="flex justify-end text-[9px] text-gray-500">
                        <span>{err.timestamp}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ANNOUNCEMENTS TAB */}
      {activeSubTab === "ANNOUNCEMENTS" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Create announcement Form */}
            <div className="glass-panel rounded-2xl p-5 space-y-4 h-fit">
              <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                <Plus className="w-4 h-4 text-violet-400" />
                Publish System Alert
              </h3>

              <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Announcement Message</label>
                  <textarea
                    rows={4}
                    value={newAnnouncementMsg}
                    onChange={(e) => setNewAnnouncementMsg(e.target.value)}
                    placeholder="Enter global notice banner text visible to all traders..."
                    className="w-full bg-brand-overlay-subtle border border-brand-border focus:border-violet-500 p-3 rounded-xl text-xs text-brand-text focus:outline-none"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Severity State</label>
                  <div className="grid grid-cols-3 gap-2 text-[10px] font-bold">
                    {(["info", "warning", "success"] as const).map((sev) => (
                      <button
                        type="button"
                        key={sev}
                        onClick={() => setNewAnnouncementSeverity(sev)}
                        className={`py-2 rounded-lg border uppercase transition-all cursor-pointer ${
                          newAnnouncementSeverity === sev
                            ? sev === "info" ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                              : sev === "warning" ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"
                              : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : "bg-brand-overlay-subtle text-gray-400 border-transparent hover:text-white-absolute"
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white-absolute text-xs font-bold transition-all shadow-lg shadow-violet-500/10 cursor-pointer"
                >
                  Publish Active Broadcast
                </button>
              </form>
            </div>

            {/* List announcements */}
            <div className="glass-panel rounded-2xl p-5 lg:col-span-2 space-y-4">
              <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-violet-400" />
                Active Announcements Checklist ({announcements.length})
              </h3>

              <div className="space-y-3">
                {announcements.length === 0 ? (
                  <div className="text-center py-16 text-gray-500 text-xs font-mono">
                    No registered announcements inside protocol memory.
                  </div>
                ) : (
                  announcements.map((ann) => (
                    <div 
                      key={ann.id} 
                      className={`p-4 rounded-xl border flex items-center justify-between gap-4 transition-all ${
                        ann.isActive 
                          ? ann.severity === "info" ? "bg-blue-950/20 border-blue-500/20 text-blue-300"
                            : ann.severity === "warning" ? "bg-yellow-950/20 border-yellow-500/20 text-yellow-300"
                            : "bg-emerald-950/20 border-emerald-500/20 text-emerald-300"
                          : "bg-brand-overlay-subtle border-brand-border text-gray-400"
                      }`}
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2 text-[9px] font-mono font-bold uppercase">
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            ann.severity === "info" ? "bg-blue-400" : ann.severity === "warning" ? "bg-yellow-400" : "bg-emerald-400"
                          }`} />
                          {ann.severity} State • {ann.timestamp}
                        </div>
                        <p className="text-xs leading-relaxed">{ann.message}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Toggle active state */}
                        <button
                          onClick={() => onToggleAnnouncement(ann.id)}
                          className={`p-2 rounded-lg cursor-pointer transition-all border ${
                            ann.isActive 
                              ? "bg-brand-overlay-active border-brand-border text-brand-text" 
                              : "bg-brand-overlay-subtle border-transparent text-gray-500 hover:text-brand-text"
                          }`}
                          title={ann.isActive ? "Deactivate alert banner" : "Activate alert banner"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete announce */}
                        <button
                          onClick={() => onDeleteAnnouncement(ann.id)}
                          className="p-2 rounded-lg bg-brand-overlay-subtle hover:bg-rose-500/10 border border-transparent hover:border-rose-500/10 text-gray-500 hover:text-rose-400 transition-all cursor-pointer"
                          title="Purge announcement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

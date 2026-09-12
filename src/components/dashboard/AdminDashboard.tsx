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
  Plus, 
  Trash2, 
  Check, 
  Info,
  Database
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
  onClearLogs,
}: AdminDashboardProps) {
  const [activeSubTab, setActiveSubTab] = useState<"OVERVIEW" | "ANALYTICS" | "LOGS" | "ANNOUNCEMENTS">("OVERVIEW");
  const [logFilter, setLogFilter] = useState<"ALL" | "SUCCESS" | "WARNING" | "FAILED">("ALL");
  const [errorSeverityFilter, setErrorSeverityFilter] = useState<"ALL" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [newAnnouncementMsg, setNewAnnouncementMsg] = useState("");
  const [newAnnouncementSeverity, setNewAnnouncementSeverity] = useState<"info" | "warning" | "success">("info");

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
  };

  return (
    <div className="space-y-6" id="admin-management-system">
      {/* Admin Panel Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-r from-violet-950/20 to-indigo-950/20 p-6 md:p-8">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-[10px] font-mono font-bold uppercase tracking-widest text-violet-300">
              <Shield className="w-3.5 h-3.5 text-violet-400" />
              L1 Administrator Node
            </div>
            <h2 className="text-2xl md:text-3xl font-display font-extrabold text-brand-text tracking-tight">
              L1 Node Administration
            </h2>
            <p className="text-sm text-gray-400 max-w-2xl leading-relaxed">
              Verify platform services, configure maintenance modes, manage announcements, and inspect system audit logs.
            </p>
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
          Announcements ({announcements.length})
        </button>
      </div>

      {/* OVERVIEW TAB */}
      {activeSubTab === "OVERVIEW" && (
        <div className="space-y-6">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Audit Logs</span>
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                </div>
              </div>
              <div>
                <div className="text-xl md:text-2xl font-mono font-bold text-brand-text">{activityLogs.length}</div>
                <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-1 font-semibold">
                  Total recorded activities
                </div>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">System Alerts</span>
                <div className="w-7 h-7 rounded-lg bg-rose-500/10 flex items-center justify-center border border-rose-500/20">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                </div>
              </div>
              <div>
                <div className="text-xl md:text-2xl font-mono font-bold text-brand-text">{errorLogs.length}</div>
                <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-1 font-semibold">
                  Recorded error events
                </div>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Announcements</span>
                <div className="w-7 h-7 rounded-lg bg-violet-500/10 flex items-center justify-center border border-violet-500/20">
                  <MessageSquare className="w-3.5 h-3.5 text-violet-400" />
                </div>
              </div>
              <div>
                <div className="text-xl md:text-2xl font-mono font-bold text-brand-text">{announcements.length}</div>
                <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-1 font-semibold">
                  Active broadcasts
                </div>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Node Status</span>
                <div className="w-7 h-7 rounded-lg bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20">
                  <Shield className="w-3.5 h-3.5 text-indigo-400" />
                </div>
              </div>
              <div>
                <div className="text-xl md:text-2xl font-mono font-bold text-brand-text">
                  {maintenanceMode ? "LOCKED" : "ACTIVE"}
                </div>
                <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-1 font-semibold">
                  {maintenanceMode ? "Maintenance mode enabled" : "Operating normally"}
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
                      Stops order placement and displays maintenance status on the interface.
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
            </div>

            {/* Recent Audit Activities */}
            <div className="glass-panel rounded-2xl p-5 lg:col-span-2 space-y-4">
              <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-violet-400" />
                Recent System Activity
              </h3>

              {activityLogs.length === 0 ? (
                <div className="text-center py-12 text-gray-500 font-mono text-xs">
                  No system activity logs recorded.
                </div>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 font-mono text-xs">
                  {activityLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="bg-brand-surface/40 border border-brand-border p-3 rounded-xl flex justify-between items-center text-[11px]">
                      <div>
                        <div className="text-brand-text font-bold">{log.action}</div>
                        <div className="text-gray-400 text-[10px]">{log.details}</div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-gray-500">{log.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ANALYTICS TAB */}
      {activeSubTab === "ANALYTICS" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="glass-panel rounded-2xl p-8 text-center space-y-2">
            <TrendingUp className="w-8 h-8 text-gray-500 mx-auto" />
            <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider">Telemetry & Metrics</h3>
            <p className="text-xs text-gray-500">Live analytics will populate based on verified network and on-chain activity.</p>
          </div>
        </div>
      )}

      {/* LOGS TAB */}
      {activeSubTab === "LOGS" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Search and Filters */}
            <div className="flex flex-wrap items-center gap-3">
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

              <div className="flex bg-brand-overlay-subtle rounded-xl p-0.5 border border-brand-border text-[10px] font-bold">
                {(["ALL", "LOW", "MEDIUM", "HIGH", "CRITICAL"] as const).map((severity) => (
                  <button
                    key={severity}
                    onClick={() => setErrorSeverityFilter(severity)}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                      errorSeverityFilter === severity ? "bg-brand-overlay-normal text-brand-text" : "text-gray-400 hover:text-brand-text"
                    }`}
                  >
                    {severity}
                  </button>
                ))}
              </div>
            </div>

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
                Activity Logs ({filteredActivities.length})
              </h3>

              <div className="overflow-y-auto max-h-[400px] space-y-2 pr-1">
                {filteredActivities.length === 0 ? (
                  <div className="text-center py-12 text-gray-500 font-mono text-xs">
                    No matching activity logs.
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
                Security & Error Logs ({filteredErrors.length})
              </h3>

              <div className="overflow-y-auto max-h-[400px] space-y-2 pr-1">
                {filteredErrors.length === 0 ? (
                  <div className="text-center py-12 text-gray-500 font-mono text-xs">
                    No matching system errors.
                  </div>
                ) : (
                  filteredErrors.map((err) => (
                    <div 
                      key={err.id} 
                      className="bg-rose-500/3 border border-rose-500/10 p-3 rounded-xl space-y-1.5 text-[11px] font-mono hover:border-rose-500/20 transition-colors"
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
                Active Announcements ({announcements.length})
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

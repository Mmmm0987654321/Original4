/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Developer Center - High-Fidelity API Playground, SDKs, Webhooks & API Keys Console
 */

import React, { useState } from "react";
import { 
  Terminal, 
  Key, 
  Play, 
  Copy, 
  Check, 
  Cpu, 
  Globe, 
  Zap, 
  ShieldCheck, 
  Settings, 
  Plus, 
  Trash2,
  Lock,
  RefreshCw,
  Code
} from "lucide-react";

interface ApiKeyItem {
  id: string;
  name: string;
  key: string;
  permissions: string[];
  created: string;
}

export default function DeveloperCenter() {
  const [activeSubTab, setActiveSubTab] = useState<"KEYS" | "PLAYGROUND" | "DOCS">("KEYS");
  
  // API Keys state
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([
    { id: "k1", name: "Production Algorithmic Trading Bot", key: "ae_pk_live_8f3d...2a99", permissions: ["READ", "TRADE"], created: "2 days ago" }
  ]);
  const [newKeyName, setNewKeyName] = useState("");
  const [permRead, setPermRead] = useState(true);
  const [permTrade, setPermTrade] = useState(false);
  const [permWithdraw, setPermWithdraw] = useState(false);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  // Playground state
  const [selectedEndpoint, setSelectedEndpoint] = useState<"TICKERS" | "BALANCE" | "PLACE_ORDER">("TICKERS");
  const [requestMethod, setRequestMethod] = useState<"GET" | "POST">("GET");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playgroundResponse, setPlaygroundResponse] = useState<any>(null);

  const handleGenerateKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;

    const idStr = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `key_${Date.now()}`;
    const finalKey = `ae_pk_live_${idStr.slice(0, 8)}...${idStr.slice(-4)}`;

    const perms: string[] = [];
    if (permRead) perms.push("READ");
    if (permTrade) perms.push("TRADE");
    if (permWithdraw) perms.push("WITHDRAW");

    const newKey: ApiKeyItem = {
      id: idStr,
      name: newKeyName,
      key: finalKey,
      permissions: perms,
      created: "Just now"
    };

    setApiKeys(prev => [...prev, newKey]);
    setNewKeyName("");
  };

  const handleCopyKey = (id: string, fullKey: string) => {
    navigator.clipboard.writeText(fullKey);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const handlePlaygroundSend = async () => {
    setIsPlaying(true);
    setPlaygroundResponse(null);

    try {
      if (selectedEndpoint === "TICKERS") {
        const { APILayer } = await import("../../lib/exchange/APILayer");
        const markets = await APILayer.fetchMarkets();
        const tickerData = markets.length > 0 
          ? markets.slice(0, 5).map((m) => ({
              symbol: `${m.symbol}/USDC`,
              price: m.price,
              change24h: m.change24h,
              volume24h: m.volume24h,
              oracle: "Hyperliquid L1",
              status: "LIVE"
            }))
          : [
              { symbol: "BTC/USDC", price: 0, status: "AWAITING_SYNC" },
              { symbol: "ETH/USDC", price: 0, status: "AWAITING_SYNC" },
              { symbol: "SOL/USDC", price: 0, status: "AWAITING_SYNC" }
            ];

        setPlaygroundResponse({
          status: "success",
          timestamp: Date.now(),
          endpoint: "/v1/tickers",
          source: "hyperliquid-nodes",
          data: tickerData
        });
      } else if (selectedEndpoint === "BALANCE") {
        const { PortfolioManager } = await import("../../lib/exchange/PortfolioManager");
        const balances = PortfolioManager.getBalances();
        setPlaygroundResponse({
          status: "success",
          timestamp: Date.now(),
          endpoint: "/v1/balance",
          collateral_type: "USDC",
          balance: {
            total_usdc: balances.balanceUSDC,
            token_balances: balances.tokenBalances,
            mode: PortfolioManager.getAccountMode()
          }
        });
      } else {
        setPlaygroundResponse({
          status: "info",
          timestamp: Date.now(),
          endpoint: "/v1/order",
          schema_type: "EIP712_ORDER_WIRE",
          message: "Order wire endpoint requires active wallet cryptographic signature payload (r, s, v).",
          required_fields: ["coin", "is_buy", "sz", "limit_px", "order_type", "reduce_only", "signature"]
        });
      }
    } catch (e: any) {
      setPlaygroundResponse({
        status: "error",
        timestamp: Date.now(),
        message: e?.message || "Failed to execute request"
      });
    } finally {
      setIsPlaying(false);
    }
  };

  return (
    <div className="space-y-6 text-gray-200 animate-in fade-in duration-300" id="developer-center-root">
      
      {/* Title Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-[9px] font-bold uppercase tracking-wider mb-2">
            <Terminal className="w-3.5 h-3.5 text-violet-400" /> High-Performance Clearing Gateway
          </div>
          <h1 className="font-display font-medium text-2xl text-brand-text tracking-tight uppercase">Developer Center</h1>
          <p className="text-xs text-gray-400 mt-1">
            Build on top of the Anonymous Liquid matching engine using low-latency REST and WebSocket feeds.
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center bg-black/40 p-1 rounded-2xl border border-brand-border shrink-0">
          {[
            { id: "KEYS", label: "API Keys Console" },
            { id: "PLAYGROUND", label: "Playground Console" },
            { id: "DOCS", label: "Endpoints Doc" }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-[10px] font-mono font-black tracking-wider transition-all cursor-pointer ${
                activeSubTab === tab.id 
                  ? "bg-violet-600 text-white-absolute" 
                  : "text-gray-400 hover:text-white-absolute"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. KEYS CONSOLE */}
      {activeSubTab === "KEYS" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Key creation sidebar */}
          <div className="lg:col-span-1 glass-panel rounded-3xl p-6 border border-brand-border space-y-4">
            <div>
              <h3 className="font-display font-bold text-brand-text text-xs uppercase tracking-wider">Generate API Access Credentials</h3>
              <p className="text-[10px] text-gray-400 mt-1">Configure individual API keys and specific permission scopes.</p>
            </div>

            <form onSubmit={handleGenerateKey} className="space-y-4 pt-2">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-gray-500 uppercase block">Application Name / Label</label>
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="e.g. Algorithmic High Frequency Bot"
                  className="w-full bg-black/40 border border-brand-border focus:border-violet-500 px-3 py-2.5 rounded-xl text-xs text-brand-text focus:outline-none font-mono"
                  required
                />
              </div>

              {/* Permissions scope checkboxes */}
              <div className="space-y-2 pt-2">
                <label className="text-[9px] font-bold text-gray-500 uppercase block">Authorized Scopes</label>
                
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2.5 bg-black/30 rounded-xl border border-brand-border text-[11px]">
                    <div>
                      <span className="text-brand-text block font-bold">READ</span>
                      <span className="text-[9px] text-gray-500">View balances, open positions, orderbook.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={permRead}
                      onChange={(e) => setPermRead(e.target.checked)}
                      className="w-4 h-4 rounded accent-violet-500"
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-black/30 rounded-xl border border-brand-border text-[11px]">
                    <div>
                      <span className="text-brand-text block font-bold font-mono text-xs">TRADE</span>
                      <span className="text-[9px] text-gray-500">Execute orders, cancel limits, adjust margin.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={permTrade}
                      onChange={(e) => setPermTrade(e.target.checked)}
                      className="w-4 h-4 rounded accent-violet-500"
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-black/30 rounded-xl border border-brand-border text-[11px]">
                    <div>
                      <span className="text-brand-text block font-bold text-rose-400">WITHDRAW</span>
                      <span className="text-[9px] text-gray-500">Initiate settlement payouts to external wallets.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={permWithdraw}
                      onChange={(e) => setPermWithdraw(e.target.checked)}
                      className="w-4 h-4 rounded accent-violet-500"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-violet-600 hover:bg-violet-500 text-white-absolute font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-violet-500/10 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Generate API Key Pair
              </button>
            </form>
          </div>

          {/* Active Keys ledger */}
          <div className="lg:col-span-2 glass-panel rounded-3xl p-6 border border-brand-border space-y-4">
            <h3 className="font-display font-bold text-brand-text text-xs uppercase tracking-wider">Active API Access Tokens</h3>

            {apiKeys.length === 0 ? (
              <div className="text-center py-20 text-gray-500 text-xs font-mono">
                No active API credentials set. Generate one using the form on the left.
              </div>
            ) : (
              <div className="space-y-4 overflow-y-auto max-h-[400px] pr-1">
                {apiKeys.map((item) => (
                  <div key={item.id} className="p-4 bg-black/35 rounded-2xl border border-brand-border space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-brand-text font-mono">{item.name}</h4>
                        <span className="text-[9px] text-gray-500 font-mono block">Created: {item.created}</span>
                      </div>
                      <button
                        onClick={() => setApiKeys(prev => prev.filter(k => k.id !== item.id))}
                        className="p-1.5 rounded hover:bg-rose-500/15 text-gray-500 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between p-2.5 bg-brand-bg rounded-xl border border-brand-border font-mono text-xs">
                      <span className="text-gray-400 select-all">{item.key}</span>
                      <button
                        onClick={() => handleCopyKey(item.id, item.key)}
                        className="p-1.5 rounded hover:bg-brand-overlay-normal text-gray-500 hover:text-brand-text cursor-pointer"
                      >
                        {copiedKeyId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {/* Permissions tags */}
                    <div className="flex flex-wrap gap-1.5">
                      {item.permissions.map(p => (
                        <span key={p} className="px-2 py-0.5 rounded bg-violet-600/10 border border-violet-500/20 text-violet-400 text-[8px] font-bold font-mono tracking-wider">
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}

      {/* 2. PLAYGROUND CONSOLE */}
      {activeSubTab === "PLAYGROUND" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Controls */}
          <div className="glass-panel rounded-3xl p-6 border border-brand-border space-y-4">
            <h3 className="font-display font-bold text-brand-text text-xs uppercase tracking-wider">API Console Playground</h3>
            <p className="text-[10px] text-gray-400 leading-normal">
              Execute low-latency request endpoints and view detailed response headers from the matching gateway.
            </p>

            <div className="space-y-3 pt-2">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-gray-500 uppercase block">Endpoint Router</label>
                <div className="grid grid-cols-3 bg-black/40 p-0.5 rounded-xl border border-brand-border">
                  {[
                    { id: "TICKERS", label: "/v1/tickers" },
                    { id: "BALANCE", label: "/v1/balance" },
                    { id: "PLACE_ORDER", label: "/v1/order" }
                  ].map((ep) => (
                    <button
                      key={ep.id}
                      onClick={() => {
                        setSelectedEndpoint(ep.id as any);
                        setRequestMethod(ep.id === "PLACE_ORDER" ? "POST" : "GET");
                      }}
                      className={`py-2 text-[10px] font-mono font-bold rounded-lg cursor-pointer transition-all ${
                        selectedEndpoint === ep.id ? "bg-violet-600 text-white-absolute" : "text-gray-400 hover:text-white-absolute"
                      }`}
                    >
                      {ep.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Request Parameters Preview */}
              <div className="space-y-2 p-3 bg-black/30 rounded-xl border border-brand-border text-[11px] font-mono">
                <span className="text-[9px] text-gray-500 font-bold block uppercase tracking-wider">Request Headers</span>
                <div className="text-gray-400 space-y-1">
                  <div><strong className="text-brand-text">Method:</strong> <span className={requestMethod === "GET" ? "text-emerald-400" : "text-yellow-500"}>{requestMethod}</span></div>
                  <div><strong className="text-brand-text">Authorization:</strong> ae_pk_live_8f3d...2a99</div>
                  <div><strong className="text-brand-text">Content-Type:</strong> application/json</div>
                </div>
              </div>

              <button
                onClick={handlePlaygroundSend}
                disabled={isPlaying}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-brand-text font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-indigo-500/10 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isPlaying ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Fetching Gateway...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-white" /> Execute Test Request
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Result terminal code blocks */}
          <div className="glass-panel rounded-3xl p-5 border border-brand-border bg-brand-surface font-mono flex flex-col justify-between h-[340px]">
            <div className="border-b border-brand-border pb-2.5 flex items-center justify-between text-[10px] text-gray-500">
              <span>RESPONSE PAYLOAD TERMINAL</span>
              <span className="text-emerald-400">● 200 OK</span>
            </div>

            <div className="flex-1 overflow-y-auto text-xs text-indigo-300 py-3 leading-relaxed whitespace-pre-wrap">
              {playgroundResponse ? (
                JSON.stringify(playgroundResponse, null, 2)
              ) : (
                <div className="text-center text-gray-600 pt-16">
                  Terminal inactive. Execute request on the left.
                </div>
              )}
            </div>

            <div className="border-t border-brand-border pt-2 flex justify-between text-[9px] text-gray-500">
              <span>Sync Protocol: HTTP/1.1</span>
              <span>Size: {playgroundResponse ? "485 B" : "0 B"}</span>
            </div>
          </div>

        </div>
      )}

      {/* 3. ENDPOINT DOCS */}
      {activeSubTab === "DOCS" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed font-sans">
          
          {/* REST Spec */}
          <div className="glass-panel rounded-3xl p-6 border border-brand-border space-y-4">
            <h3 className="font-display font-bold text-brand-text text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-violet-400" /> REST API Endpoints Specifications
            </h3>

            <div className="space-y-4">
              <div className="space-y-1.5 border-b border-brand-border pb-3">
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono text-[9px] font-bold">GET</span>
                <span className="font-mono text-brand-text ml-2 font-bold">/v1/tickers</span>
                <p className="text-[10px] text-gray-400">Fetch active spot & perp oracle price indices and 24h change ratios.</p>
              </div>

              <div className="space-y-1.5 border-b border-brand-border pb-3">
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono text-[9px] font-bold">GET</span>
                <span className="font-mono text-brand-text ml-2 font-bold">/v1/balance</span>
                <p className="text-[10px] text-gray-400">Get your total collateral, accessible clearing funds, and locked margins.</p>
              </div>

              <div className="space-y-1.5">
                <span className="px-1.5 py-0.5 rounded bg-yellow-500/10 text-yellow-500 font-mono text-[9px] font-bold">POST</span>
                <span className="font-mono text-brand-text ml-2 font-bold">/v1/order</span>
                <p className="text-[10px] text-gray-400">Place spot/perp limits, market fills, iceberg orders, or stop targets.</p>
              </div>
            </div>
          </div>

          {/* WebSockets Spec */}
          <div className="glass-panel rounded-3xl p-6 border border-brand-border space-y-4">
            <h3 className="font-display font-bold text-brand-text text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-violet-400" /> WebSockets Feeds Feed
            </h3>

            <p className="text-[11px] text-gray-400 leading-normal">
              Maintain ultra-low-latency real-time state connections by establishing a WebSocket pipe directly with our matching nodes.
            </p>

            <div className="p-3 bg-black/35 rounded-xl border border-brand-border font-mono text-xs">
              <span className="text-gray-400 block font-bold text-[9px] uppercase tracking-wider mb-1">Websocket URI</span>
              <span className="text-brand-text">wss://api.aether.exchange/v1/ws</span>
            </div>

            <div className="space-y-2 pt-2">
              <span className="text-[10px] font-bold text-gray-500 uppercase block tracking-wider">Subscribable Feed Topics</span>
              <ul className="list-disc pl-4 space-y-1 text-gray-400 text-[11px]">
                <li><strong className="text-brand-text font-mono">trades:</strong> Streaming ledger of actual matches globally.</li>
                <li><strong className="text-brand-text font-mono">l2Book:</strong> Streaming top 50 depth bid-ask updates.</li>
                <li><strong className="text-brand-text font-mono">orders:</strong> Private stream push for user order trigger alerts.</li>
              </ul>
            </div>
          </div>

        </div>
      )}

      {/* Security warning notice block */}
      <div className="p-4 bg-violet-950/10 border border-violet-950/30 rounded-2xl text-[10px] text-gray-500 leading-relaxed flex gap-3">
        <ShieldCheck className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
        <span>
          Anonymous Liquid Developer API permissions are local and fully protected. Never share your secret private API access keys with third parties or unverified clients. Settle actions are authenticated in gasless L1 consensus.
        </span>
      </div>

    </div>
  );
}

import React, { useState, useEffect, useMemo } from "react";
import { X, ChevronDown } from "lucide-react";
import { Position, OpenOrder } from "../../types";
import {validateChartTrigger} from "../../lib/chartTradingSafety";

interface TpSlModalProps {
  position: Position;
  openOrders: OpenOrder[];
  onClose: () => void;
  onSave: (tpPrice: number | null, slPrice: number | null) => Promise<void> | void;
  priceOnly?:boolean;
  compact?:boolean;
  initialPrices?:{tp?:number|null;sl?:number|null};
  blockingMessage?:string|null;
  tradingEnabled?: boolean;
  onSetupRequired?: () => void | boolean | Promise<boolean>;
  onCancelOrder?: (id: string) => Promise<void> | void;
}

export default function TpSlModal({ 
  position, 
  openOrders = [], 
  onClose, 
  onSave, 
  tradingEnabled = true,
  onSetupRequired,
  onCancelOrder,
  priceOnly=false,
  compact=false,
  initialPrices,
  blockingMessage=null,
}: TpSlModalProps) {
  const isLong = position.type === "LONG";
  const entryPrice = position.entryPrice;
  const size = position.size;
  const leverage = position.leverage;
  // Missing venue leverage must not cause division by zero or fabricated ROI.
  // When unavailable, percentage target refers to the entry-price movement.
  const targetLeverage = Number.isFinite(leverage) && leverage > 0 ? leverage : 1;
  const hasVerifiedLeverage = Number.isFinite(leverage) && leverage > 0;

  // Unit modes: "PRICE" | "PERCENT" | "PNL"
  const [tpMode, setTpMode] = useState<"PRICE" | "PERCENT" | "PNL">(initialPrices?.tp!=null||compact?"PRICE":"PERCENT");
  const [slMode, setSlMode] = useState<"PRICE" | "PERCENT" | "PNL">(initialPrices?.sl!=null||compact?"PRICE":"PERCENT");

  // Input string values
  const [tpInput, setTpInput] = useState<string>(initialPrices?.tp!=null&&Number.isFinite(initialPrices.tp)&&initialPrices.tp>0?String(initialPrices.tp):"");
  const [slInput, setSlInput] = useState<string>(initialPrices?.sl!=null&&Number.isFinite(initialPrices.sl)&&initialPrices.sl>0?String(initialPrices.sl):"");

  // Dropdown open states
  const [showTpDropdown, setShowTpDropdown] = useState(false);
  const [showSlDropdown, setShowSlDropdown] = useState(false);

  // Theme support
  const [activeThemeId, setActiveThemeId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("pref_theme_id") || "cosmic-slate";
    }
    return "cosmic-slate";
  });

  useEffect(() => {
    const handlePrefUpdate = () => {
      setActiveThemeId(localStorage.getItem("pref_theme_id") || "cosmic-slate");
    };
    window.addEventListener("preferences-updated", handlePrefUpdate);
    return () => {
      window.removeEventListener("preferences-updated", handlePrefUpdate);
    };
  }, []);

  const getButtonTextStyle = (themeId: string) => {
    if (
      themeId === "cosmic-slate" ||
      themeId === "hyper-gold" ||
      themeId === "stealth-matte"
    ) {
      return "var(--bg-main, #040812)";
    }
    return "#FFFFFF";
  };

  // The parent refreshes account/market data with new position objects.
  // Only reset an editor when switching to a genuinely different position,
  // never when Lighter quotes or account snapshots update.
  useEffect(() => {
    setTpInput(initialPrices?.tp!=null&&Number.isFinite(initialPrices.tp)&&initialPrices.tp>0?String(initialPrices.tp):"");
    setSlInput(initialPrices?.sl!=null&&Number.isFinite(initialPrices.sl)&&initialPrices.sl>0?String(initialPrices.sl):"");
    setTpMode(initialPrices?.tp!=null||compact?"PRICE":"PERCENT");
    setSlMode(initialPrices?.sl!=null||compact?"PRICE":"PERCENT");
    setSaveError("");
  }, [position.id, position.symbol, position.type]);

  // Existing real position triggers derived from openOrders matching sourceCoin (PRIMARY PARITY)
  const existingPosTriggers = useMemo(() => {
    const posKey = position.sourceCoin || position.symbol;
    if (!posKey) {
      return [];
    }
    const normPosKey = String(posKey).trim().toUpperCase();

    return openOrders.filter((order) => {
      if (order.isSpot === true) return false;
      if (order.tpsl !== "tp" && order.tpsl !== "sl") return false;
      const ordKey = order.sourceCoin || order.symbol;
      return String(ordKey ?? "").trim().toUpperCase() === normPosKey;
    });
  }, [openOrders, position.sourceCoin, position.symbol]);

  // Helper to convert TP price to other metrics
  const getTpMetricsForPrice = (priceVal: number) => {
    const diff = isLong ? priceVal - entryPrice : entryPrice - priceVal;
    const pnl = diff * size;
    const percent = (entryPrice > 0 ? diff / entryPrice : 0) * 100 * targetLeverage;
    return { pnl, percent };
  };

  // Helper to convert SL price to other metrics
  const getSlMetricsForPrice = (priceVal: number) => {
    const diff = isLong ? entryPrice - priceVal : priceVal - entryPrice;
    const pnl = diff * size;
    const percent = (entryPrice > 0 ? diff / entryPrice : 0) * 100 * targetLeverage;
    return { pnl, percent };
  };

  // Compute actual numeric TP price based on current input and mode
  const getCalculatedTpPrice = (): number | null => {
    if (!tpInput || isNaN(parseFloat(tpInput))) return null;
    const val = parseFloat(tpInput);

    if (tpMode === "PRICE") {
      return val;
    } else if (tpMode === "PERCENT") {
      const change = (val / 100) / targetLeverage;
      return isLong ? entryPrice * (1 + change) : entryPrice * (1 - change);
    } else { // PNL mode
      const diff = val / size;
      return isLong ? entryPrice + diff : entryPrice - diff;
    }
  };

  // Compute actual numeric SL price based on current input and mode
  const getCalculatedSlPrice = (): number | null => {
    if (!slInput || isNaN(parseFloat(slInput))) return null;
    const val = parseFloat(slInput);

    if (slMode === "PRICE") {
      return val;
    } else if (slMode === "PERCENT") {
      const change = (val / 100) / targetLeverage;
      return isLong ? entryPrice * (1 - change) : entryPrice * (1 + change);
    } else { // PNL mode
      const diff = val / size;
      return isLong ? entryPrice - diff : entryPrice + diff;
    }
  };

  // When changing TP Mode, convert current input value to keep in sync
  const handleTpModeChange = (newMode: "PRICE" | "PERCENT" | "PNL") => {
    const currentPrice = getCalculatedTpPrice();
    setTpMode(newMode);
    setShowTpDropdown(false);

    if (!currentPrice) {
      setTpInput("");
      return;
    }

    if (newMode === "PRICE") {
      setTpInput(currentPrice.toFixed(2));
    } else if (newMode === "PERCENT") {
      const metrics = getTpMetricsForPrice(currentPrice);
      setTpInput(Math.abs(metrics.percent).toFixed(1));
    } else {
      const metrics = getTpMetricsForPrice(currentPrice);
      setTpInput(Math.abs(metrics.pnl).toFixed(2));
    }
  };

  // When changing SL Mode, convert current input value to keep in sync
  const handleSlModeChange = (newMode: "PRICE" | "PERCENT" | "PNL") => {
    const currentPrice = getCalculatedSlPrice();
    setSlMode(newMode);
    setShowSlDropdown(false);

    if (!currentPrice) {
      setSlInput("");
      return;
    }

    if (newMode === "PRICE") {
      setSlInput(currentPrice.toFixed(2));
    } else if (newMode === "PERCENT") {
      const metrics = getSlMetricsForPrice(currentPrice);
      setSlInput(Math.abs(metrics.percent).toFixed(1));
    } else {
      const metrics = getSlMetricsForPrice(currentPrice);
      setSlInput(Math.abs(metrics.pnl).toFixed(2));
    }
  };

  // Handle Save
  const [saving,setSaving]=useState(false);
  const [verifyingSetup,setVerifyingSetup]=useState(false);
  const [saveError,setSaveError]=useState("");
  const handleSave = async () => {
    if(blockingMessage){setSaveError(blockingMessage);return;}
    if (!tradingEnabled) {
      if(verifyingSetup)return;
      if(!onSetupRequired){setSaveError("Trading verification is unavailable; reconnect your wallet.");return;}
      setSaveError("");
      setVerifyingSetup(true);
      try {
        // A verified wallet may already have all permissions. Keep this form
        // open when the read-only recheck succeeds, so users can confirm TP/SL
        // without opening another approval flow.
        const alreadyApproved=await onSetupRequired();
        if(alreadyApproved!==true){
          // The parent has opened the existing single wallet setup sheet.
          onClose();
        }
      } catch(e){
        setSaveError(e instanceof Error?e.message:"Could not verify existing trading approvals.");
      } finally {
        setVerifyingSetup(false);
      }
      return;
    }
    if (!tpInput.trim() && !slInput.trim()) return;
    const tpPrice = getCalculatedTpPrice();
    const slPrice = getCalculatedSlPrice();
    if(saving)return;
    if((tpInput.trim()&&(!Number.isFinite(tpPrice)||!tpPrice||tpPrice<=0))||
       (slInput.trim()&&(!Number.isFinite(slPrice)||!slPrice||slPrice<=0))){
      setSaveError("Enter a valid positive trigger price.");return;
    }
    if(tpPrice!==null){
      const problem=validateChartTrigger(position,"tp",tpPrice);
      if(problem){setSaveError("Take Profit: "+problem);return;}
    }
    if(slPrice!==null){
      const problem=validateChartTrigger(position,"sl",slPrice);
      if(problem){setSaveError("Stop Loss: "+problem);return;}
    }
    setSaving(true);setSaveError("");
    try{await onSave(tpPrice,slPrice);}catch(e){
      setSaveError(e instanceof Error?e.message:"Lighter TP/SL was not accepted.");
    }finally{setSaving(false);}
  };

  const currentTpPrice = getCalculatedTpPrice();
  const currentSlPrice = getCalculatedSlPrice();

  const tpMetrics = currentTpPrice ? getTpMetricsForPrice(currentTpPrice) : null;
  const slMetrics = currentSlPrice ? getSlMetricsForPrice(currentSlPrice) : null;

  // Preset helper
  const applyTpPreset = (percentVal: number) => {
    setTpMode("PERCENT");
    setTpInput(percentVal.toString());
  };

  const applySlPreset = (percentVal: number) => {
    setSlMode("PERCENT");
    setSlInput(percentVal.toString());
  };

  return (
    <div className={`fixed inset-0 z-[800] flex items-center justify-center bg-black/70 font-sans p-3 sm:p-4`}>
      {/* Premium highly compact popup wrapper */}
      <div role="dialog" aria-modal="true" aria-labelledby="tpsl-sheet-title"
      className="bg-brand-bg border border-brand-border rounded-xl w-full max-w-[430px] max-h-[calc(100dvh-24px)] p-3 sm:p-4 shadow-2xl relative text-brand-text overflow-y-auto overscroll-contain">
        
        {/* Close Button */}
        <button 
          onClick={onClose}
          type="button"
          className="absolute top-4 right-4 text-brand-muted hover:text-brand-text transition-colors cursor-pointer z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Title Block with custom branding circle */}
        <div className="flex items-center gap-2.5 mb-3.5 pr-6">
          <div className="w-[20px] h-[20px] rounded bg-brand-primary/10 border border-brand-primary flex items-center justify-center shrink-0">
            <div className="w-1.5 h-1.5 rounded-full bg-brand-primary" />
          </div>
          <h3 id="tpsl-sheet-title" className="text-base sm:text-lg font-bold tracking-tight text-brand-text">
            TP / SL Order Settings
          </h3>
        </div>

        {/* Info label subheader (Micro-dense) */}
        <div className="mb-3 px-1 py-1 flex flex-wrap items-center justify-between gap-2 text-xs text-brand-muted border-b border-brand-divider/20 pb-2">
          <span className="flex items-center gap-1.5 font-bold">
            <span>{position.symbol}-PERP</span>
            <span className={`px-1 py-0.2 rounded text-[8px] font-black tracking-wider ${isLong ? "bg-emerald-500/10 text-brand-profit border border-emerald-500/20" : "bg-rose-500/10 text-brand-loss border border-rose-500/20"}`}>
              {position.type}
            </span>
            {hasVerifiedLeverage&&<span>{leverage}x</span>}
          </span>
          <span className="font-semibold">Entry Price: ${entryPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
        </div>

        {/* TP / SL Inputs */}
        <div className="space-y-2.5">
          
          {/* Take Profit Card Block */}
          <div className="relative flex flex-col gap-1">
            <div className="bg-brand-overlay-subtle hover:bg-brand-overlay-normal border border-brand-border/50 focus-within:border-brand-primary/80 rounded-xl p-2.5 flex justify-between items-center transition-all">
              <div className="flex-1 flex flex-col mr-2">
                <span className="text-[11px] font-semibold text-brand-muted">
                  {tpMode === "PRICE" ? "Profit Price" : tpMode === "PERCENT" ? "Profit %" : "Profit USD"}
                </span>
                <input
                  type="number"
                  step="any"
                  value={tpInput}
                  onChange={(e) => setTpInput(e.target.value)}
                  placeholder={tpMode === "PRICE" ? "None" : "0.00"}
                  className="w-full bg-transparent border-none text-sm font-bold font-mono text-brand-text focus:outline-none placeholder-brand-muted/30 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none mt-0.5"
                />
              </div>

              {/* Dropdown Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowTpDropdown(!showTpDropdown);
                    setShowSlDropdown(false);
                  }}
                  className="bg-brand-overlay-normal border border-brand-border/40 hover:bg-brand-overlay-active rounded-lg px-2.5 py-1 text-[11px] font-bold text-brand-text flex items-center gap-1 cursor-pointer transition-all select-none min-w-[105px] h-8 justify-between"
                >
                  <span>
                    {tpMode === "PRICE" ? "Profit Price" : tpMode === "PERCENT" ? "Profit %" : "Profit USD"}
                  </span>
                  <ChevronDown className="w-3 h-3 text-brand-muted shrink-0" />
                </button>

                {showTpDropdown && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-brand-card border border-brand-border/80 rounded-lg shadow-2xl overflow-hidden py-1 animate-fadeIn">
                    <button
                      type="button"
                      onClick={() => handleTpModeChange("PERCENT")}
                      className={`w-full px-2.5 py-2 text-left text-[11px] font-semibold transition-colors block cursor-pointer ${
                        tpMode === "PERCENT"
                          ? "bg-brand-text text-brand-bg font-bold"
                          : "hover:bg-brand-overlay-normal text-brand-sub hover:text-brand-text"
                      }`}
                    >
                      Profit %
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTpModeChange("PNL")}
                      className={`w-full px-2.5 py-2 text-left text-[11px] font-semibold transition-colors block cursor-pointer ${
                        tpMode === "PNL"
                          ? "bg-brand-text text-brand-bg font-bold"
                          : "hover:bg-brand-overlay-normal text-brand-sub hover:text-brand-text"
                      }`}
                    >
                      Profit USD
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTpModeChange("PRICE")}
                      className={`w-full px-2.5 py-2 text-left text-[11px] font-semibold transition-colors block cursor-pointer ${
                        tpMode === "PRICE"
                          ? "bg-brand-text text-brand-bg font-bold"
                          : "hover:bg-brand-overlay-normal text-brand-sub hover:text-brand-text"
                      }`}
                    >
                      Profit Price
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Stop Loss Card Block */}
          <div className="relative flex flex-col gap-1">
            <div className="bg-brand-overlay-subtle hover:bg-brand-overlay-normal border border-brand-border/50 focus-within:border-brand-loss/80 rounded-xl p-2.5 flex justify-between items-center transition-all">
              <div className="flex-1 flex flex-col mr-2">
                <span className="text-[11px] font-semibold text-brand-muted">
                  {slMode === "PRICE" ? "Loss Price" : slMode === "PERCENT" ? "Loss %" : "Loss USD"}
                </span>
                <input
                  type="number"
                  step="any"
                  value={slInput}
                  onChange={(e) => setSlInput(e.target.value)}
                  placeholder={slMode === "PRICE" ? "None" : "0.00"}
                  className="w-full bg-transparent border-none text-sm font-bold font-mono text-brand-text focus:outline-none placeholder-brand-muted/30 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none mt-0.5"
                />
              </div>

              {/* Dropdown Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowSlDropdown(!showSlDropdown);
                    setShowTpDropdown(false);
                  }}
                  className="bg-brand-overlay-normal border border-brand-border/40 hover:bg-brand-overlay-active rounded-lg px-2.5 py-1 text-[11px] font-bold text-brand-text flex items-center gap-1 cursor-pointer transition-all select-none min-w-[105px] h-8 justify-between"
                >
                  <span>
                    {slMode === "PRICE" ? "Loss Price" : slMode === "PERCENT" ? "Loss %" : "Loss USD"}
                  </span>
                  <ChevronDown className="w-3 h-3 text-brand-muted shrink-0" />
                </button>

                {showSlDropdown && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-brand-card border border-brand-border/80 rounded-lg shadow-2xl overflow-hidden py-1 animate-fadeIn">
                    <button
                      type="button"
                      onClick={() => handleSlModeChange("PERCENT")}
                      className={`w-full px-2.5 py-2 text-left text-[11px] font-semibold transition-colors block cursor-pointer ${
                        slMode === "PERCENT"
                          ? "bg-brand-text text-brand-bg font-bold"
                          : "hover:bg-brand-overlay-normal text-brand-sub hover:text-brand-text"
                      }`}
                    >
                      Loss %
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSlModeChange("PNL")}
                      className={`w-full px-2.5 py-2 text-left text-[11px] font-semibold transition-colors block cursor-pointer ${
                        slMode === "PNL"
                          ? "bg-brand-text text-brand-bg font-bold"
                          : "hover:bg-brand-overlay-normal text-brand-sub hover:text-brand-text"
                      }`}
                    >
                      Loss USD
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSlModeChange("PRICE")}
                      className={`w-full px-2.5 py-2 text-left text-[11px] font-semibold transition-colors block cursor-pointer ${
                        slMode === "PRICE"
                          ? "bg-brand-text text-brand-bg font-bold"
                          : "hover:bg-brand-overlay-normal text-brand-sub hover:text-brand-text"
                      }`}
                    >
                      Loss Price
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>

        {/* Existing Real Triggers Section (PRIMARY PARITY) */}
        {!compact && existingPosTriggers.length > 0 && (
          <div className="mt-2.5 bg-brand-overlay-subtle rounded-xl p-2.5 border border-brand-border/40 space-y-1.5 font-mono text-[10px]">
            <span className="text-[8px] font-extrabold uppercase tracking-wider text-brand-muted block">
              Existing TP / SL
            </span>
            <div className="space-y-1 max-h-[120px] overflow-y-auto pr-0.5">
              {existingPosTriggers.map((ord) => {
                const isTp = ord.tpsl === "tp";
                const hasFinitePrice = typeof ord.triggerPrice === "number" && Number.isFinite(ord.triggerPrice);
                const priceDisplay = hasFinitePrice
                  ? `$${ord.triggerPrice!.toLocaleString(undefined, { minimumFractionDigits: 1 })}`
                  : "--";
                const canCancel = typeof ord.oid === "number" && Number.isFinite(ord.oid);

                return (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between py-1 px-2 rounded-lg bg-brand-card border border-brand-border/30"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1 py-0.2 rounded text-[8px] font-black tracking-wider uppercase ${
                          isTp
                            ? "bg-emerald-500/10 text-brand-profit border border-emerald-500/20"
                            : "bg-rose-500/10 text-brand-loss border border-rose-500/20"
                        }`}
                      >
                        {ord.tpsl?.toUpperCase()}
                      </span>
                      <span className="text-brand-text font-bold text-[10px]">
                        @ {priceDisplay}
                      </span>
                    </div>

                    {canCancel && onCancelOrder && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (typeof ord.oid !== "number" || !Number.isFinite(ord.oid)) return;
                          await onCancelOrder(ord.id);
                        }}
                        className="text-[9px] font-bold text-brand-loss hover:text-brand-loss/80 bg-brand-loss/10 hover:bg-brand-loss/20 px-2 py-0.5 rounded border border-brand-loss/20 transition-all cursor-pointer select-none"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Dynamic calculations summary (micro-compact size) */}
        {!compact && <div className="mt-3 bg-brand-overlay-subtle rounded-xl p-3 border border-brand-border/40 space-y-2 text-xs">
          {/* Take Profit Live Analysis */}
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-brand-muted font-bold text-[9px] uppercase tracking-wider">Take Profit Target</span>
              <span className="text-brand-profit font-extrabold text-[11px]">
                {currentTpPrice ? `$${currentTpPrice.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}` : "Not Set"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px] border-t border-brand-divider/10 pt-1">
              <div className="flex justify-between">
                <span className="text-brand-muted">Est. Profit:</span>
                <span className="text-brand-profit font-bold">
                  {tpMetrics && entryPrice>0 && size>0 ? `+$${tpMetrics.pnl.toFixed(2)}` : "--"}
                </span>
              </div>
              <div className="flex justify-between border-l border-brand-divider/10 pl-2">
                <span className="text-brand-muted">ROI:</span>
                <span className="text-brand-profit font-bold">
                  {hasVerifiedLeverage && tpMetrics ? `+${tpMetrics.percent.toFixed(1)}%` : "--"}
                </span>
              </div>
            </div>
          </div>

          {/* Stop Loss Live Analysis */}
          <div className="space-y-1 pt-2 border-t border-brand-divider/20">
            <div className="flex justify-between items-center">
              <span className="text-brand-muted font-bold text-[9px] uppercase tracking-wider">Stop Loss Target</span>
              <span className="text-brand-loss font-extrabold text-[11px]">
                {currentSlPrice ? `$${currentSlPrice.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}` : "Not Set"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px] border-t border-brand-divider/10 pt-1">
              <div className="flex justify-between">
                <span className="text-brand-muted">Est. Loss:</span>
                <span className="text-brand-loss font-bold">
                  {slMetrics && entryPrice>0 && size>0 ? `-$${Math.abs(slMetrics.pnl).toFixed(2)}` : "--"}
                </span>
              </div>
              <div className="flex justify-between border-l border-brand-divider/10 pl-2">
                <span className="text-brand-muted">ROI:</span>
                <span className="text-brand-loss font-bold">
                  {hasVerifiedLeverage && slMetrics ? `-${Math.abs(slMetrics.percent).toFixed(1)}%` : "--"}
                </span>
              </div>
            </div>
          </div>
        </div>}

        {/* Quick Percent Buttons Side-By-Side Layout (dense styling) */}
        {!compact && <div className="grid grid-cols-2 gap-3 border-t border-brand-divider/10 pt-2.5 mt-2.5">
          {/* TP Presets */}
          <div className="space-y-1">
            <span className="text-[8px] text-brand-muted uppercase font-bold tracking-wider block text-center">TP Presets</span>
            <div className="grid grid-cols-4 gap-0.5">
              {[10, 25, 50, 100].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyTpPreset(p)}
                  aria-pressed={tpMode === "PERCENT" && Number(tpInput) === p}
                  className={`py-1 min-w-0 rounded border text-[10px] font-bold transition-colors cursor-pointer text-center ${tpMode === "PERCENT" && Number(tpInput) === p ? "bg-brand-text text-brand-bg border-brand-text" : "bg-brand-overlay-subtle text-brand-text border-brand-border hover:bg-brand-overlay-normal"}`}
                >
                  +{p}%
                </button>
              ))}
            </div>
          </div>

          {/* SL Presets */}
          <div className="space-y-1 border-l border-brand-divider/10 pl-3">
            <span className="text-[8px] text-brand-muted uppercase font-bold tracking-wider block text-center">SL Presets</span>
            <div className="grid grid-cols-4 gap-0.5">
              {[5, 10, 25, 50].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applySlPreset(p)}
                  aria-pressed={slMode === "PERCENT" && Number(slInput) === p}
                  className={`py-1 min-w-0 rounded border text-[10px] font-bold transition-colors cursor-pointer text-center ${slMode === "PERCENT" && Number(slInput) === p ? "bg-brand-text text-brand-bg border-brand-text" : "bg-brand-overlay-subtle text-brand-text border-brand-border hover:bg-brand-overlay-normal"}`}
                >
                  -{p}%
                </button>
              ))}
            </div>
          </div>
        </div>}

        {saveError&&<p role="alert" className="text-xs text-brand-loss mt-2">{saveError}</p>}
        {blockingMessage&&<p role="alert" className="mt-2 rounded-md border border-rose-400/60 bg-rose-950/40 p-2 text-xs font-semibold text-white">{blockingMessage}</p>}
        {!blockingMessage&&!tradingEnabled && (
          <div className="mt-3 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-brand-text">
            This wallet's trading permissions have not yet been verified for this session.
            Check existing approvals first. Any missing exchange permission requires your explicit wallet confirmation.
          </div>
        )}
        {/* Actions stay visible above phone navigation */}
        <div className="grid grid-cols-2 gap-2 mt-3.5 border-t border-brand-divider/10 pt-3 sticky bottom-0 z-20 bg-brand-bg pb-1">
          <button
            onClick={onClose}
            type="button"
            className="w-full min-w-0 h-11 rounded-md border border-brand-border bg-brand-surface text-brand-text hover:bg-brand-overlay-normal font-bold text-xs transition-colors cursor-pointer text-center flex items-center justify-center select-none"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            type="button"
            disabled={!!blockingMessage||saving||verifyingSetup||(tradingEnabled && !tpInput.trim() && !slInput.trim())}
            className="w-full min-w-0 h-11 rounded-md bg-brand-text text-brand-bg font-bold text-xs sm:text-sm transition-opacity cursor-pointer text-center flex items-center justify-center select-none hover:opacity-90 disabled:bg-brand-surface disabled:text-brand-muted disabled:border disabled:border-brand-border disabled:cursor-not-allowed"
          >
            {saving?"Saving TP/SL…":verifyingSetup?"Checking Approvals…":blockingMessage?"Position unavailable":tradingEnabled ? "Confirm TP / SL" : "Verify Trading"}
          </button>
        </div>

      </div>
    </div>
  );
}

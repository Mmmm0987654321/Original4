/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Lock, Info, ChevronDown, CheckSquare, Square, Wallet, Cpu, Key, Loader2 } from "lucide-react";
import { TokenMetadata, getMaxLeverageForSymbol } from "../../types";
import { useLanguage } from "../../lib/LanguageContext";
import { MarketRegistryService } from "../../lib/exchange/MarketRegistry";

export interface OrderOptions {
  leverage?: number;
  marginMode?: "CROSS" | "ISOLATED";
  reduceOnly?: boolean;
  postOnly?: boolean;
  timeInForce?: "GTC" | "IOC" | "ALO" | "FOK";
  stopPrice?: number;
  tpPrice?: number;
  slPrice?: number;
}

interface OrderFormProps {
  symbol: string;
  isPerp: boolean;
  currentPrice: number;
  balanceUSDC: number;
  tokenBalances?: Record<string, number>;
  builderFeeApproved: boolean;
  walletAddress?: string;
  onConnectWallet?: () => void;
  onPlaceOrder: (
    side: "BUY" | "SELL",
    price: number,
    size: number,
    type: "LIMIT" | "MARKET" | "STOP" | "TP_SL",
    options: OrderOptions
  ) => void;
  onRequestApproval: () => void;
  selectedPricePreset?: number;
}

export default function OrderForm({
  symbol,
  isPerp,
  currentPrice,
  balanceUSDC,
  tokenBalances,
  builderFeeApproved,
  walletAddress = "",
  onConnectWallet,
  onPlaceOrder,
  onRequestApproval,
  selectedPricePreset,
}: OrderFormProps) {
  const { t } = useLanguage();
  const [orderSide, setOrderSide] = useState<"BUY" | "SELL">("BUY");
  const [orderType, setOrderType] = useState<"LIMIT" | "MARKET" | "STOP">("LIMIT");
  const [priceInput, setPriceInput] = useState("");
  const [sizeInput, setSizeInput] = useState("");
  const [leverage, setLeverage] = useState(10);
  const [marginMode, setMarginMode] = useState<"CROSS" | "ISOLATED">("CROSS");

  // Registry metadata
  const registryReady = MarketRegistryService.isReady();
  const marketMeta = MarketRegistryService.getMarket(symbol);
  const maxLeverageFromMeta = marketMeta.maxLeverage || 50;
  const szDecimals = marketMeta.szDecimals ?? 4;

  // Load and clamp leverage dynamically for symbol from Central Market Registry
  useEffect(() => {
    const maxAllowed = maxLeverageFromMeta;
    const savedSymbolLeverage = localStorage.getItem(`leverage_${symbol}`);
    const generalPreference = localStorage.getItem("pref_leverage");
    let chosenLeverage = savedSymbolLeverage 
      ? parseInt(savedSymbolLeverage) 
      : (generalPreference ? parseInt(generalPreference) : 10);

    if (chosenLeverage > maxAllowed) {
      chosenLeverage = maxAllowed;
    }
    setLeverage(chosenLeverage);
  }, [symbol, maxLeverageFromMeta]);

  // Advanced configurations
  const [reduceOnly, setReduceOnly] = useState(false);
  const [postOnly, setPostOnly] = useState(false);
  const [timeInForce, setTimeInForce] = useState<"GTC" | "IOC" | "ALO">("GTC");
  const [stopPrice, setStopPrice] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Automatically align postOnly with selected Time In Force
  useEffect(() => {
    if (timeInForce === "ALO") {
      setPostOnly(true);
    } else if (timeInForce === "IOC") {
      setPostOnly(false);
    }
  }, [timeInForce]);

  // Reset Time In Force and Post Only options when non-limit orders are selected
  useEffect(() => {
    if (orderType === "MARKET") {
      setTimeInForce("GTC");
      setPostOnly(false);
    }
  }, [orderType]);

  // New Take Profit & Stop Loss UI states
  const [isTpSlEnabled, setIsTpSlEnabled] = useState(false);
  const [tpUnit, setTpUnit] = useState<"%" | "$">("%");
  const [slUnit, setSlUnit] = useState<"%" | "$">("%");
  const [tpPriceInput, setTpPriceInput] = useState("");
  const [slPriceInput, setSlPriceInput] = useState("");
  const [tpGainInput, setTpGainInput] = useState("");
  const [slLossInput, setSlLossInput] = useState("");
  const [showTpUnitDropdown, setShowTpUnitDropdown] = useState(false);
  const [showSlUnitDropdown, setShowSlUnitDropdown] = useState(false);

  // Sync preset price click from Order Book
  useEffect(() => {
    if (selectedPricePreset) {
      setPriceInput(selectedPricePreset.toString());
    }
  }, [selectedPricePreset]);

  // Sync base market price when switching tokens
  useEffect(() => {
    if (orderType === "MARKET") {
      setPriceInput(currentPrice.toString());
    } else if (!priceInput) {
      setPriceInput(currentPrice.toString());
    }
  }, [currentPrice, orderType]);

  const priceNum = parseFloat(priceInput) || 0;
  const sizeNum = parseFloat(sizeInput) || 0;
  
  // Total trade value calculations
  const totalValue = priceNum * sizeNum;
  
  // Custom margin requirements based on selected leverage
  const requiredMargin = isPerp ? totalValue / leverage : totalValue;
  
  // Total fee rates (combined exchange + platform fees)
  const totalFeeRate = isPerp 
    ? 0.0005 // 0.05% Total fee on Perpetuals
    : (orderSide === "SELL" ? 0.001 : 0); // 0.1% on Spot Sell, 0% FREE on Spot Buy

  const totalEstimatedFee = totalValue * totalFeeRate;

  const basePrice = orderType === "MARKET" ? currentPrice : (priceNum || currentPrice);

  // Check if ALO limit order would immediately execute as a taker
  const wouldAloImmediatelyExecute = orderType === "LIMIT" && timeInForce === "ALO" && priceNum > 0 && (
    orderSide === "BUY" ? priceNum >= currentPrice : priceNum <= currentPrice
  );

  // Sync TP and SL targets dynamically when basePrice or orderSide changes
  useEffect(() => {
    if (basePrice <= 0) return;
    
    // Recalculate TP Price if gain value is present
    if (tpGainInput) {
      const gainVal = parseFloat(tpGainInput);
      if (!isNaN(gainVal)) {
        if (tpUnit === "%") {
          const targetPrice = orderSide === "BUY"
            ? basePrice * (1 + gainVal / 100)
            : basePrice * (1 - gainVal / 100);
          setTpPriceInput(targetPrice.toFixed(2));
        } else {
          const targetPrice = orderSide === "BUY"
            ? basePrice + gainVal
            : basePrice - gainVal;
          setTpPriceInput(targetPrice.toFixed(2));
        }
      }
    }
    
    // Recalculate SL Price if loss value is present
    if (slLossInput) {
      const lossVal = parseFloat(slLossInput);
      if (!isNaN(lossVal)) {
        if (slUnit === "%") {
          const targetPrice = orderSide === "BUY"
            ? basePrice * (1 - lossVal / 100)
            : basePrice * (1 + lossVal / 100);
          setSlPriceInput(targetPrice.toFixed(2));
        } else {
          const targetPrice = orderSide === "BUY"
            ? basePrice - lossVal
            : basePrice + lossVal;
          setSlPriceInput(targetPrice.toFixed(2));
        }
      }
    }
  }, [basePrice, orderSide]);

  const handleTpUnitChange = (newUnit: "%" | "$") => {
    setTpUnit(newUnit);
    const tpVal = parseFloat(tpPriceInput);
    if (!isNaN(tpVal) && basePrice > 0) {
      if (newUnit === "%") {
        const pct = orderSide === "BUY"
          ? ((tpVal - basePrice) / basePrice) * 100
          : ((basePrice - tpVal) / basePrice) * 100;
        setTpGainInput(pct.toFixed(2));
      } else {
        const diff = orderSide === "BUY"
          ? tpVal - basePrice
          : basePrice - tpVal;
        setTpGainInput(diff.toFixed(2));
      }
    }
  };

  const handleSlUnitChange = (newUnit: "%" | "$") => {
    setSlUnit(newUnit);
    const slVal = parseFloat(slPriceInput);
    if (!isNaN(slVal) && basePrice > 0) {
      if (newUnit === "%") {
        const pct = orderSide === "BUY"
          ? ((basePrice - slVal) / basePrice) * 100
          : ((slVal - basePrice) / basePrice) * 100;
        setSlLossInput(pct.toFixed(2));
      } else {
        const diff = orderSide === "BUY"
          ? basePrice - slVal
          : slVal - basePrice;
        setSlLossInput(diff.toFixed(2));
      }
    }
  };

  const spotUsdcBal = tokenBalances?.USDC || 0;
  const spotAssetBal = tokenBalances?.[symbol] || 0;

  const handlePercentagePreset = (percent: number) => {
    let maxAvailVal = 0;
    if (isPerp) {
      maxAvailVal = balanceUSDC * leverage;
    } else {
      if (orderSide === "BUY") {
        maxAvailVal = spotUsdcBal;
      } else {
        maxAvailVal = spotAssetBal * (priceNum || currentPrice);
      }
    }
    const size = maxAvailVal * (percent / 100) / (priceNum || currentPrice);
    setSizeInput(size > 0 ? size.toFixed(Math.min(szDecimals, 8)) : "0.00");
  };

  const handleExecute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!registryReady || !marketMeta.enabled) {
      return;
    }
    if (!walletAddress) {
      if (onConnectWallet) onConnectWallet();
      return;
    }
    if (!builderFeeApproved) {
      onRequestApproval();
      return;
    }
    if (sizeNum <= 0) return;

    // Block immediate taker execution on ALO orders
    if (orderType === "LIMIT" && timeInForce === "ALO" && priceNum > 0) {
      const wouldExecute = orderSide === "BUY" ? priceNum >= currentPrice : priceNum <= currentPrice;
      if (wouldExecute) {
        return;
      }
    }

    onPlaceOrder(
      orderSide,
      priceNum,
      sizeNum,
      orderType === "STOP" ? "STOP" : ((isTpSlEnabled && (tpPriceInput || slPriceInput)) ? "TP_SL" : orderType),
      {
        leverage: isPerp ? leverage : undefined,
        reduceOnly,
        postOnly: orderType === "LIMIT" ? postOnly : false,
        timeInForce: orderType === "LIMIT" ? timeInForce : "GTC",
        stopPrice: orderType === "STOP" ? (parseFloat(stopPrice) || currentPrice) : undefined,
        tpPrice: isTpSlEnabled && tpPriceInput ? parseFloat(tpPriceInput) : undefined,
        slPrice: isTpSlEnabled && slPriceInput ? parseFloat(slPriceInput) : undefined,
      }
    );

    setSizeInput("");
    setStopPrice("");
    setTpPriceInput("");
    setSlPriceInput("");
    setTpGainInput("");
    setSlLossInput("");
  };

  return (
    <div className="bg-brand-bg/80 border border-brand-border rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between relative overflow-hidden h-full" id="order-entry-form">
      
      {/* 1. Locked Overlay: Wallet Not Connected */}
      {!walletAddress && (
        <div className="absolute inset-0 bg-brand-bg/95 backdrop-blur-md z-20 flex flex-col items-center justify-center p-4 text-center">
          <div className="w-10 h-10 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center mb-3">
            <Wallet className="w-5 h-5 text-accent" />
          </div>
          <h4 className="font-display font-black text-brand-text text-[10px] uppercase tracking-widest mb-1">{t("not_connected")}</h4>
          <p className="text-[10px] text-gray-500 max-w-[240px] leading-relaxed mb-4">
            Anyone can browse live order books, leaderboards, and markets. Connect a decentralized wallet to execute transactions.
          </p>
          <button
            onClick={onConnectWallet}
            className="w-full max-w-[160px] py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-xl bg-accent hover:opacity-90 text-brand-bg shadow-lg cursor-pointer transition-all active:scale-98"
            id="restricted-panel-connect-btn"
          >
            {t("connect_wallet")}
          </button>
        </div>
      )}



      <form onSubmit={handleExecute} className="space-y-3.5">
        {/* BUY / SELL Switcher Tab */}
        <div className="flex bg-brand-overlay-subtle rounded-xl p-1 border border-brand-border">
          <button
            type="button"
            onClick={() => setOrderSide("BUY")}
            className={`flex-1 py-1.5 sm:py-2 rounded-lg text-[10px] sm:text-xs font-bold transition-all cursor-pointer ${
              orderSide === "BUY"
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/10 shadow-sm"
                : "text-gray-400 hover:text-white-absolute"
            }`}
          >
            {t("buy")} / LONG
          </button>
          <button
            type="button"
            onClick={() => setOrderSide("SELL")}
            className={`flex-1 py-1.5 sm:py-2 rounded-lg text-[10px] sm:text-xs font-bold transition-all cursor-pointer ${
              orderSide === "SELL"
                ? "bg-rose-500/10 text-rose-400 border border-rose-500/10 shadow-sm"
                : "text-gray-400 hover:text-white-absolute"
            }`}
          >
            {t("sell")} / SHORT
          </button>
        </div>

        {/* Order Types */}
        <div className="flex bg-brand-overlay-subtle rounded-xl p-0.5 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase border border-brand-border justify-between">
          {(["LIMIT", "MARKET", "STOP"] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setOrderType(type)}
              className={`flex-1 py-1 rounded-lg text-center cursor-pointer transition-all ${
                orderType === type ? "bg-brand-overlay-normal text-brand-text" : "text-gray-500 hover:text-gray-200"
              }`}
            >
              {type === "LIMIT" ? t("limit") : type === "MARKET" ? t("market") : type}
            </button>
          ))}
        </div>

        {/* Leverage and margin options ONLY on Perpetuals */}
        {isPerp && (
          <div className="bg-brand-surface/60 border border-[#1C2A3A] p-3 rounded-xl space-y-2.5">
            <div className="flex justify-between items-center text-xs">
              <span className="text-gray-400 font-semibold text-[11px]">Position Margin</span>
              <div className="flex gap-1">
                {(["CROSS", "ISOLATED"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setMarginMode(mode)}
                    className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold transition-all ${
                      marginMode === mode
                        ? "bg-accent/15 text-accent border border-accent/30"
                        : "bg-brand-overlay-subtle text-gray-500 hover:text-gray-300"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Leverage slider */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono">
                <span className="text-gray-400">{t("leverage")} Factor</span>
                <span className="text-accent font-bold">{leverage}x</span>
              </div>
              <input
                type="range"
                min="1"
                max={maxLeverageFromMeta}
                value={leverage}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setLeverage(val);
                  localStorage.setItem(`leverage_${symbol}`, val.toString());
                }}
                className="w-full accent-accent h-1 bg-brand-overlay-normal rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] font-mono text-gray-500">
                <span>1x</span>
                <span>{Math.floor(maxLeverageFromMeta / 2)}x</span>
                <span>{maxLeverageFromMeta}x</span>
              </div>
            </div>
          </div>
        )}

        {/* Form Inputs (Price & Size) */}
        <div className="space-y-3">
          {orderType !== "MARKET" && (
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">{t("price")} (USDC)</label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full bg-brand-overlay-subtle border border-brand-border hover:border-accent/40 focus:border-accent pl-3 pr-16 py-2 rounded-xl text-xs text-right text-brand-text font-mono focus:outline-none transition-all"
                  placeholder="0.00"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500 select-none">USDC</span>
              </div>
            </div>
          )}

          {orderType === "STOP" && (
            <div className="space-y-1 animate-in slide-in-from-top-1 duration-100">
              <label className="text-[10px] font-bold text-accent tracking-wider uppercase">Stop Trigger Price (USDC)</label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  value={stopPrice}
                  onChange={(e) => setStopPrice(e.target.value)}
                  className="w-full bg-brand-overlay-subtle border border-brand-border hover:border-accent/40 focus:border-accent pl-3 pr-16 py-2 rounded-xl text-xs text-right text-brand-text font-mono focus:outline-none transition-all"
                  placeholder={currentPrice.toString()}
                  required
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-accent select-none">USDC</span>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex justify-between items-center text-[10px] font-bold tracking-wider uppercase">
              <span className="text-gray-400">{t("size")} ({symbol})</span>
              <span className="text-brand-muted font-mono flex items-center gap-1">
                <span>Avail:</span>
                <span className="text-accent font-semibold">
                  {isPerp 
                    ? `$${balanceUSDC.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC` 
                    : orderSide === "BUY" 
                      ? `$${spotUsdcBal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC` 
                      : `${spotAssetBal.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} ${symbol}`
                  }
                </span>
              </span>
            </div>
            <div className="relative">
              <input
                type="number"
                step="0.001"
                value={sizeInput}
                onChange={(e) => setSizeInput(e.target.value)}
                className="w-full bg-brand-overlay-subtle border border-brand-border hover:border-accent/40 focus:border-accent pl-3 pr-16 py-2 rounded-xl text-xs text-right text-brand-text font-mono focus:outline-none transition-all"
                placeholder="0.00"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-500 select-none">{symbol}</span>
            </div>
          </div>

          {/* Quick percentages */}
          <div className="grid grid-cols-4 gap-1">
            {[10, 25, 50, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => handlePercentagePreset(pct)}
                className="py-0.5 sm:py-1 bg-brand-overlay-subtle hover:bg-brand-overlay-normal border border-brand-border hover:border-brand-border rounded-lg text-[9px] sm:text-[10px] font-mono font-bold text-gray-500 hover:text-brand-text transition-all cursor-pointer"
              >
                {pct}%
              </button>
            ))}
          </div>

          {/* Premium Take Profit / Stop Loss Section */}
          <div className="border-b border-brand-border/40 pb-4 space-y-4">
            <div 
              className="flex items-center gap-3 select-none cursor-pointer group py-1" 
              onClick={() => setIsTpSlEnabled(!isTpSlEnabled)}
            >
              {/* Custom Screenshot Styled Checkbox */}
              <div className={`w-[22px] h-[22px] rounded-[6px] border-[2.2px] transition-all flex items-center justify-center ${
                isTpSlEnabled 
                  ? "border-[#4bf2c6] bg-transparent" 
                  : "border-gray-600 bg-transparent group-hover:border-gray-500"
              }`}>
                {isTpSlEnabled && (
                  <div className="w-[10px] h-[10px] rounded-[2px] bg-[#4bf2c6]" />
                )}
              </div>
              <span className="text-[14px] sm:text-[15px] font-bold text-white tracking-wide font-sans">
                Take Profit / Stop Loss
              </span>
            </div>

            {isTpSlEnabled && (
              <div className="grid grid-cols-2 gap-3.5 animate-in fade-in slide-in-from-top-1.5 duration-150 pt-1">
                {/* Take Profit Target Price */}
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    value={tpPriceInput}
                    onChange={(e) => {
                      setTpPriceInput(e.target.value);
                      const tpVal = parseFloat(e.target.value);
                      if (!isNaN(tpVal) && basePrice > 0) {
                        if (tpUnit === "%") {
                          const pct = orderSide === "BUY"
                            ? ((tpVal - basePrice) / basePrice) * 100
                            : ((basePrice - tpVal) / basePrice) * 100;
                          setTpGainInput(pct.toFixed(2));
                        } else {
                          const diff = orderSide === "BUY"
                            ? tpVal - basePrice
                            : basePrice - tpVal;
                          setTpGainInput(diff.toFixed(2));
                        }
                      } else {
                        setTpGainInput("");
                      }
                    }}
                    className="w-full h-[48px] bg-[#0c1017] border border-gray-800 focus:border-[#4bf2c6]/60 px-4 rounded-[14px] text-sm text-brand-text font-mono focus:outline-none transition-all placeholder:text-gray-500 placeholder:font-semibold placeholder:font-sans"
                    placeholder="TP Price"
                  />
                </div>

                {/* Gain Percentage/Dollar Input with Dropdown */}
                <div className="relative">
                  <div className="flex h-[48px] bg-[#0c1017] border border-gray-800 focus-within:border-[#4bf2c6]/60 rounded-[14px] overflow-hidden transition-all px-4 items-center justify-between">
                    <input
                      type="number"
                      step="0.1"
                      value={tpGainInput}
                      onChange={(e) => {
                        setTpGainInput(e.target.value);
                        const gainVal = parseFloat(e.target.value);
                        if (!isNaN(gainVal) && basePrice > 0) {
                          if (tpUnit === "%") {
                            const targetPrice = orderSide === "BUY"
                              ? basePrice * (1 + gainVal / 100)
                              : basePrice * (1 - gainVal / 100);
                            setTpPriceInput(targetPrice.toFixed(2));
                          } else {
                            const targetPrice = orderSide === "BUY"
                              ? basePrice + gainVal
                              : basePrice - gainVal;
                            setTpPriceInput(targetPrice.toFixed(2));
                          }
                        } else {
                          setTpPriceInput("");
                        }
                      }}
                      className="w-full bg-transparent text-sm text-brand-text font-mono focus:outline-none placeholder:text-gray-500 placeholder:font-semibold placeholder:font-sans pr-1"
                      placeholder={tpUnit === "%" ? "Gain %" : "Gain $"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowTpUnitDropdown(!showTpUnitDropdown)}
                      className="flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-brand-text transition-colors cursor-pointer select-none"
                    >
                      <span className="text-sm font-semibold text-[#8a939f]">{tpUnit === "%" ? "%" : "$"}</span>
                      <svg className={`w-3.5 h-3.5 text-gray-500 transition-transform ${showTpUnitDropdown ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  </div>

                  {showTpUnitDropdown && (
                    <>
                      <div className="fixed inset-0 z-35" onClick={() => setShowTpUnitDropdown(false)} />
                      <div className="absolute right-0 top-[52px] w-[54px] bg-[#111824] border border-gray-800 rounded-[14px] shadow-2xl z-50 flex flex-col py-1.5 divide-y divide-gray-800 animate-in fade-in duration-100">
                        <button
                          type="button"
                          onClick={() => {
                            handleTpUnitChange("$");
                            setShowTpUnitDropdown(false);
                          }}
                          className={`w-full py-2 text-xs font-bold text-center cursor-pointer transition-colors ${
                            tpUnit === "$" ? "text-[#4bf2c6]" : "text-gray-400 hover:text-brand-text"
                          }`}
                        >
                          $
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleTpUnitChange("%");
                            setShowTpUnitDropdown(false);
                          }}
                          className={`w-full py-2 text-xs font-bold text-center cursor-pointer transition-colors ${
                            tpUnit === "%" ? "text-[#4bf2c6]" : "text-gray-400 hover:text-brand-text"
                          }`}
                        >
                          %
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Stop Loss Target Price */}
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    value={slPriceInput}
                    onChange={(e) => {
                      setSlPriceInput(e.target.value);
                      const slVal = parseFloat(e.target.value);
                      if (!isNaN(slVal) && basePrice > 0) {
                        if (slUnit === "%") {
                          const pct = orderSide === "BUY"
                            ? ((basePrice - slVal) / basePrice) * 100
                            : ((slVal - basePrice) / basePrice) * 100;
                          setSlLossInput(pct.toFixed(2));
                        } else {
                          const diff = orderSide === "BUY"
                            ? basePrice - slVal
                            : slVal - basePrice;
                          setSlLossInput(diff.toFixed(2));
                        }
                      } else {
                        setSlLossInput("");
                      }
                    }}
                    className="w-full h-[48px] bg-[#0c1017] border border-gray-800 focus:border-rose-500/50 px-4 rounded-[14px] text-sm text-brand-text font-mono focus:outline-none transition-all placeholder:text-gray-500 placeholder:font-semibold placeholder:font-sans"
                    placeholder="SL Price"
                  />
                </div>

                {/* Loss Percentage/Dollar Input with Dropdown */}
                <div className="relative">
                  <div className="flex h-[48px] bg-[#0c1017] border border-gray-800 focus-within:border-rose-500/50 rounded-[14px] overflow-hidden transition-all px-4 items-center justify-between">
                    <input
                      type="number"
                      step="0.1"
                      value={slLossInput}
                      onChange={(e) => {
                        setSlLossInput(e.target.value);
                        const lossVal = parseFloat(e.target.value);
                        if (!isNaN(lossVal) && basePrice > 0) {
                          if (slUnit === "%") {
                            const targetPrice = orderSide === "BUY"
                              ? basePrice * (1 - lossVal / 100)
                              : basePrice * (1 + lossVal / 100);
                            setSlPriceInput(targetPrice.toFixed(2));
                          } else {
                            const targetPrice = orderSide === "BUY"
                              ? basePrice - lossVal
                              : basePrice + lossVal;
                            setSlPriceInput(targetPrice.toFixed(2));
                          }
                        } else {
                          setSlPriceInput("");
                        }
                      }}
                      className="w-full bg-transparent text-sm text-brand-text font-mono focus:outline-none placeholder:text-gray-500 placeholder:font-semibold placeholder:font-sans pr-1"
                      placeholder={slUnit === "%" ? "Loss %" : "Loss $"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSlUnitDropdown(!showSlUnitDropdown)}
                      className="flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-brand-text transition-colors cursor-pointer select-none"
                    >
                      <span className="text-sm font-semibold text-[#8a939f]">{slUnit === "%" ? "%" : "$"}</span>
                      <svg className={`w-3.5 h-3.5 text-gray-500 transition-transform ${showSlUnitDropdown ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  </div>

                  {showSlUnitDropdown && (
                    <>
                      <div className="fixed inset-0 z-35" onClick={() => setShowSlUnitDropdown(false)} />
                      <div className="absolute right-0 top-[52px] w-[54px] bg-[#111824] border border-gray-800 rounded-[14px] shadow-2xl z-50 flex flex-col py-1.5 divide-y divide-gray-800 animate-in fade-in duration-100">
                        <button
                          type="button"
                          onClick={() => {
                            handleSlUnitChange("$");
                            setShowSlUnitDropdown(false);
                          }}
                          className={`w-full py-2 text-xs font-bold text-center cursor-pointer transition-colors ${
                            slUnit === "$" ? "text-[#4bf2c6]" : "text-gray-400 hover:text-brand-text"
                          }`}
                        >
                          $
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleSlUnitChange("%");
                            setShowSlUnitDropdown(false);
                          }}
                          className={`w-full py-2 text-xs font-bold text-center cursor-pointer transition-colors ${
                            slUnit === "%" ? "text-[#4bf2c6]" : "text-gray-400 hover:text-brand-text"
                          }`}
                        >
                          %
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Advanced / TIF / Post-Only / Reduce-Only Accordion */}
          <div className="border border-brand-border bg-brand-surface/40 rounded-xl p-2.5 space-y-2">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex w-full items-center justify-between text-[11px] font-bold text-gray-400 hover:text-brand-text transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-1.5 uppercase tracking-wider">Advanced Options</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showAdvanced ? "rotate-180" : ""}`} />
            </button>

            {showAdvanced && (
              <div className="pt-2 border-t border-brand-border space-y-3 text-xs animate-in fade-in duration-150">
                {/* Reduce Only */}
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 flex items-center gap-1 text-[11px]">
                    Reduce Only
                    <span className="group relative">
                      <Info className="w-3 h-3 text-gray-500 cursor-help" />
                      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block w-44 bg-brand-surface text-[9px] p-2 rounded-lg border border-brand-border shadow-xl leading-normal text-gray-300 z-30 font-normal">
                        Ensures the order can only shrink or close an active leverage position.
                      </span>
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={reduceOnly}
                    onChange={(e) => setReduceOnly(e.target.checked)}
                    className="w-4 h-4 rounded accent-accent bg-brand-bg border-brand-border cursor-pointer"
                  />
                </div>

                {/* Post Only (Only relevant for LIMIT and GTC) */}
                {orderType === "LIMIT" && timeInForce === "GTC" && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 flex items-center gap-1 text-[11px]">
                      Post Only
                      <span className="group relative">
                        <Info className="w-3 h-3 text-gray-500 cursor-help" />
                        <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block w-44 bg-brand-surface text-[9px] p-2 rounded-lg border border-brand-border shadow-xl leading-normal text-gray-300 z-30 font-normal">
                          Guarantees order is placed only as a maker order, saving on taker execution fees.
                        </span>
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={postOnly}
                      onChange={(e) => setPostOnly(e.target.checked)}
                      className="w-4 h-4 rounded accent-accent bg-brand-bg border-brand-border cursor-pointer"
                    />
                  </div>
                )}

                {/* Time in Force Selector */}
                {(orderType === "LIMIT" || orderType === "STOP") && (
                  <div className="flex flex-col gap-1 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">Time In Force</span>
                      <div className="flex bg-brand-overlay-subtle border border-brand-border rounded-lg p-0.5 font-mono text-[9px]">
                        {(["GTC", "IOC", "ALO"] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setTimeInForce(mode)}
                            className={`px-1.5 py-0.5 rounded transition-all cursor-pointer relative group ${
                              timeInForce === mode
                                ? "bg-brand-overlay-normal text-accent font-bold border border-brand-border/30"
                                : "text-gray-500 hover:text-gray-200"
                            }`}
                          >
                            {mode}
                            {/* Hover Tooltip */}
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block w-48 bg-[#090d16] border border-brand-border p-2 rounded-lg shadow-xl text-[9px] font-sans text-gray-300 leading-normal z-50 text-left normal-case pointer-events-none">
                              <span className="font-bold text-accent block mb-0.5">{mode}</span>
                              {mode === "GTC" && "GTC: Order stays active until filled or cancelled"}
                              {mode === "IOC" && "IOC: Execute immediately then cancel remaining quantity"}
                              {mode === "ALO" && "ALO: Only adds liquidity and never executes immediately"}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Trade Metadata & Statistics Calculator */}
        <div className="border-t border-brand-border pt-3 space-y-1.5 text-[11px] font-mono">
          <div className="flex justify-between items-center">
            <span className="text-gray-500 font-semibold">Total Order Value:</span>
            <span className="text-brand-text font-bold">${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-500 font-semibold">{isPerp ? "Required Collateral:" : "Required USDC:"}</span>
            <span className="text-brand-text font-bold">${requiredMargin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-500 font-semibold flex items-center gap-1">
              <span>Total Est. Fee ({isPerp ? "0.05%" : orderSide === "BUY" ? "0% FREE" : "0.1%"}):</span>
              <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/10 text-emerald-400 font-sans border border-emerald-500/20">All-Inclusive</span>
            </span>
            <span className="text-emerald-400 font-bold">
              {totalEstimatedFee === 0 ? "$0.0000 (0% FREE)" : `$${totalEstimatedFee.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`}
            </span>
          </div>
          {isPerp && totalValue > 0 && (
            <div className="flex justify-between items-center border-t border-brand-border/40 pt-1 mt-1 text-[10px]">
              <span className="text-gray-500 font-semibold">Est. Liquidation Price:</span>
              <span className="text-amber-400 font-bold">
                ${(orderSide === "BUY" 
                  ? basePrice * (1 - 0.9 / leverage) 
                  : basePrice * (1 + 0.9 / leverage)
                ).toLocaleString(undefined, { minimumFractionDigits: basePrice > 1000 ? 1 : 2 })}
              </span>
            </div>
          )}
        </div>

        {/* Real-time ALO Execution Warning */}
        {wouldAloImmediatelyExecute && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 text-[10px] md:text-xs text-amber-400 font-medium leading-normal animate-fadeIn flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>This order would immediately execute and ALO orders cannot take liquidity.</span>
          </div>
        )}

        {/* Final Execution Action Button */}
        <button
          type="submit"
          disabled={wouldAloImmediatelyExecute || !registryReady || !marketMeta.enabled}
          className={`w-full py-2 sm:py-2.5 rounded-xl font-display font-bold text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
            orderSide === "BUY"
              ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-brand-text shadow-emerald-500/10 hover:shadow-emerald-500/20 active:scale-98"
              : "bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-brand-text shadow-rose-500/10 hover:shadow-rose-500/20 active:scale-98"
          }`}
          id="order-submit-button"
        >
          {!registryReady ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading Live Market Registry...</span>
            </>
          ) : !marketMeta.enabled ? (
            <span>Market Unavailable</span>
          ) : (
            <span>{orderSide === "BUY" ? "Place Buy / Long Order" : "Place Sell / Short Order"}</span>
          )}
        </button>
      </form>
    </div>
  );
}

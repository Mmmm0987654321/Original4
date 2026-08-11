import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import { Position, getMaxLeverageForSymbol } from "../../types";

interface LeverageModalProps {
  position: Position;
  onClose: () => void;
  onSave: (leverage: number) => void;
}

export default function LeverageModal({ position, onClose, onSave }: LeverageModalProps) {
  const [leverage, setLeverage] = useState<number>(position.leverage);
  const maxAllowed = getMaxLeverageForSymbol(position.symbol);

  useEffect(() => {
    setLeverage(position.leverage);
  }, [position]);

  const handleSave = () => {
    onSave(leverage);
  };

  const presets = [1, 2, 5, 10, 20, maxAllowed].filter((v, i, self) => self.indexOf(v) === i && v <= maxAllowed);

  const positionValue = position.size * position.markPrice;
  const estimatedMargin = positionValue / leverage;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] font-sans px-4">
      {/* Small, compact popup wrapper */}
      <div className="bg-brand-card border border-brand-border rounded-2xl w-full max-w-[360px] sm:max-w-[480px] md:max-w-[560px] lg:max-w-[620px] p-5 sm:p-7 shadow-2xl relative animate-in zoom-in-95 duration-150 text-brand-text select-none">
        
        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-brand-muted hover:text-brand-text transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Title Block */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-[26px] h-[26px] rounded-lg border-2 border-violet-500 flex items-center justify-center bg-transparent">
            <div className="w-2.5 h-2.5 rounded-full bg-violet-500" />
          </div>
          <h3 className="text-base font-bold tracking-tight text-brand-text">
            Adjust Leverage
          </h3>
        </div>

        {/* Info label */}
        <div className="mb-4 px-1 py-1 flex items-center justify-between text-[11px] font-mono text-brand-sub border-b border-brand-border/40 pb-2">
          <span>{position.symbol} {position.type}</span>
          <span>Position Value: ${positionValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
        </div>

        {/* Selected Leverage Display */}
        <div className="text-center py-4 bg-brand-surface rounded-xl border border-brand-border mb-4">
          <span className="text-4xl font-black font-mono text-violet-400">{leverage}x</span>
          <p className="text-[10px] text-brand-muted font-bold uppercase tracking-widest mt-1">
            Current Leverage
          </p>
        </div>

        {/* Slider Input */}
        <div className="space-y-2 mb-5 px-1">
          <input
            type="range"
            min="1"
            max={maxAllowed}
            step="1"
            value={leverage}
            onChange={(e) => setLeverage(Number(e.target.value))}
            className="w-full accent-violet-500 h-1 bg-brand-surface rounded-lg cursor-pointer appearance-none"
          />
          <div className="flex justify-between text-[10px] font-mono text-brand-muted">
            <span>1x</span>
            <span>{maxAllowed}x Max</span>
          </div>
        </div>

        {/* Preset Buttons Grid */}
        <div className="space-y-1 mb-5">
          <span className="text-[9px] text-brand-muted uppercase font-bold tracking-wider block text-left pl-1">Presets</span>
          <div className="grid grid-cols-7 gap-1">
            {presets.map((p) => (
              <button
                key={p}
                onClick={() => setLeverage(p)}
                className={`py-1 text-center rounded text-[10px] font-mono font-bold transition-all cursor-pointer ${
                  leverage === p
                    ? "bg-violet-600 text-white"
                    : "bg-brand-surface hover:bg-violet-500/10 text-brand-sub hover:text-violet-400"
                }`}
              >
                {p}x
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Margin Impact Statement */}
        <div className="bg-brand-surface rounded-xl p-3 border border-brand-border space-y-1.5 text-[11px] font-mono mb-5">
          <div className="flex justify-between items-center text-brand-sub">
            <span>Required Margin:</span>
            <span className="text-brand-text font-bold">${estimatedMargin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC</span>
          </div>
          <div className="flex justify-between items-center text-brand-sub">
            <span>Liquidation Price:</span>
            <span className="text-rose-400 font-bold">
              ${(position.type === "LONG" 
                ? position.entryPrice * (1 - 1 / leverage) * 1.02 
                : position.entryPrice * (1 + 1 / leverage) * 0.98
              ).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
            </span>
          </div>
          <p className="text-[9px] text-brand-muted italic text-center mt-1 pt-1 border-t border-brand-border/40">
            Note: Higher leverage increases your liquidation risk.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2 text-xs font-bold text-brand-sub hover:text-brand-text bg-brand-surface hover:bg-brand-overlay-normal rounded-xl border border-brand-border transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 py-2 text-xs font-bold text-white bg-violet-600 hover:bg-violet-500 rounded-xl shadow-lg shadow-violet-600/10 transition-all cursor-pointer"
          >
            Confirm
          </button>
        </div>

      </div>
    </div>
  );
}

import React from "react";

/**
 * The existing original-chart resize handle and the new Advanced chart's
 * resize handle both leave space at the bottom-right for this compact switch.
 * This never changes trading, wallet, or position execution.
 */
export default function ChartModeToggle({
  active,advancedAvailable,onChange,inline=false,
}:{
  active:"vibe"|"original";
  advancedAvailable:boolean;
  onChange:(next:"vibe"|"original")=>void;
  inline?:boolean;
}){
  return <div className={`${inline?"relative z-10 shrink-0":"absolute bottom-[2px] right-1 z-[45]"} flex items-center gap-0.5 rounded-md border border-brand-border bg-brand-card/95 px-0.5 py-0.5 shadow-sm`}
      role="group" aria-label="Chart engine">
    <button type="button" aria-label="Advanced chart" aria-pressed={active==="vibe"}
      title={advancedAvailable?"Show Advanced chart":"Advanced feed not verified for this market"}
      disabled={!advancedAvailable} onClick={()=>onChange("vibe")}
      className={`rounded ${inline?"px-1.5 py-1 text-[10px]":"px-1.5 py-1 text-[10px]"} font-semibold leading-tight transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${active==="vibe"?"bg-brand-primary text-brand-bg":"text-brand-sub hover:text-brand-text hover:bg-brand-overlay-normal"}`}>Advanced</button>
    <button type="button" aria-label="Original chart" aria-pressed={active==="original"}
      title="Return to original HideDex chart" onClick={()=>onChange("original")}
      className={`rounded px-1.5 py-1 text-[10px] font-semibold leading-tight transition-colors ${active==="original"?"bg-brand-primary text-brand-bg":"text-brand-sub hover:text-brand-text hover:bg-brand-overlay-normal"}`}>Original</button>
  </div>;
}

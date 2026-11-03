import React from "react";

/** One original HideDex terminal geometry for both exchange adapters.
 * No signing, market data, order execution or exchange state is implemented here.
 */
export function HideDexTradeGrid({children}:{children:React.ReactNode}) {
  return <div id="terminal-trade-grid" className="grid grid-cols-12 gap-0 mb-0 items-stretch w-full min-w-0" style={{display:"grid"}}>{children}</div>;
}
export function HideDexOrderForm({children}:{children:React.ReactNode}) {
  return <div id="terminal-order-form"
    className="col-span-7 min-w-0 bg-brand-bg border-y border-r border-brand-border rounded-none p-1 md:p-2 flex flex-col h-full shadow-none relative">
    {children}
  </div>;
}

/** Original desktop/tablet chart and Order Book host shared by all venues. */
export function HideDexTopMarketPane({children}:{children:React.ReactNode}) {
  return <div id="terminal-top-chart-panel"
    className="hidden md:block mb-0 bg-brand-bg border-b border-brand-border rounded-none p-0 shadow-none overflow-visible">
    {children}
  </div>;
}

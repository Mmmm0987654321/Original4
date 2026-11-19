/** Compare a browser-visible price with independently fetched exchange market data.
 * The exchange quote decides market execution. This prevents stale-display
 * mistakes; it is NOT a sandbox against malicious same-origin scripts.
 */
export function requireFreshMarketReference(
  displayedPrice:number, exchangePrice:number, maxDeviationBps:number,
):number {
  if(!Number.isFinite(exchangePrice)||exchangePrice<=0)
    throw Error("Verified exchange market price unavailable. No order sent.");
  if(!Number.isFinite(displayedPrice)||displayedPrice<=0)
    throw Error("Displayed market price unavailable. Refresh before trading.");
  if(!Number.isFinite(maxDeviationBps)||maxDeviationBps<=0||maxDeviationBps>1000)
    throw Error("Invalid price-deviation limit.");
  const deviation=Math.abs(displayedPrice/exchangePrice-1)*10000;
  if(!Number.isFinite(deviation)||deviation>maxDeviationBps)
    throw Error("Exchange price changed from the displayed quote. Refresh the market before trading; no order sent.");
  return exchangePrice;
}

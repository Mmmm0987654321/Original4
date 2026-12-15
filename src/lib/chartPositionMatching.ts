/**
 * Match an exchange position or order to one exact PERP instrument.
 *
 * Raw Hyperliquid sourceCoin takes precedence: never treat two HIP-3 dex
 * instruments with the same display ticker as the same market.
 * Some older/legacy records have only symbol; accept those aliases only
 * for unprefixed standard perpetual markets.
 */
export type MarketRecordIdentity = {
  sourceCoin?: string | null;
  symbol?: string | null;
  isSpot?: boolean;
};

export function plainPerpTicker(value:string):string {
  return String(value||"").trim().toUpperCase()
    .replace(/\/(?:USDC|USD)$/,"")
    .replace(/[-_.](?:PERP|USD|USDC)$/,"");
}

export function belongsToPerpMarket(
  record:MarketRecordIdentity,
  rawMarketCoin:string,
  displayMarketSymbol:string,
):boolean {
  if(record.isSpot)return false;
  const raw=String(rawMarketCoin||"").trim().toUpperCase();
  if(!raw)return false;
  const source=String(record.sourceCoin||"").trim().toUpperCase();
  if(source)return source===raw;

  // HIP-3 / indexed market aliases are ambiguous without a source ID.
  if(raw.includes(":") || raw.startsWith("@"))return false;
  const display=plainPerpTicker(displayMarketSymbol);
  const recordTicker=plainPerpTicker(String(record.symbol||""));
  return !!display && !!recordTicker && display===recordTicker;
}

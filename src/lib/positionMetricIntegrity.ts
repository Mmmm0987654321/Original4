/**
 * Only historical/exchange-reported numbers may drive the displayed position
 * metrics. Missing exchange fields are not evidence of 0% risk or zero PnL.
 * This is display-only; trade sizing/signatures use the venue's original data.
 */
export interface PositionMetricAvailability {
  entry: boolean;
  mark: boolean;
  margin: boolean;
  pnl: boolean;
  roi: boolean;
  liquidation: boolean;
}
export interface LivePositionMetricInputs {
  signedSize: number;
  entryPx: number;
  liveMarkPx: number;
  snapshotPositionValue: number;
  snapshotPnl: number;
  snapshotRoe: number; // Hyperliquid's returnOnEquity as fraction, NOT percent
  marginUsed: number;
  liquidationPx: number;
}
const validPrice = (x: number) => Number.isFinite(x) && x > 0;
export function deriveHyperliquidPositionMetrics(i: LivePositionMetricInputs) {
  const size = Math.abs(i.signedSize);
  const hasSize = validPrice(size);
  const entryValid = validPrice(i.entryPx);
  const marginValid = Number.isFinite(i.marginUsed) && i.marginUsed >= 0;
  const fallbackMark = hasSize && validPrice(Math.abs(i.snapshotPositionValue))
    ? Math.abs(i.snapshotPositionValue) / size : NaN;
  const mark = validPrice(i.liveMarkPx) ? i.liveMarkPx : fallbackMark;
  const markValid = validPrice(mark);
  const livePnl = markValid && entryValid && hasSize
    ? (mark - i.entryPx) * i.signedSize : NaN;
  const hasPnl = Number.isFinite(livePnl) || Number.isFinite(i.snapshotPnl);
  const pnl = Number.isFinite(livePnl) ? livePnl :
    Number.isFinite(i.snapshotPnl) ? i.snapshotPnl : 0;
  const liveRoi = Number.isFinite(livePnl) && marginValid && i.marginUsed > 0
    ? 100 * livePnl / i.marginUsed : NaN;
  const hasRoi = Number.isFinite(liveRoi) || Number.isFinite(i.snapshotRoe);
  const roi = Number.isFinite(liveRoi) ? liveRoi :
    Number.isFinite(i.snapshotRoe) ? i.snapshotRoe * 100 : 0;
  const availability: PositionMetricAvailability = {
    entry: entryValid,
    mark: markValid,
    margin: marginValid,
    pnl: hasPnl,
    roi: hasRoi,
    liquidation: validPrice(i.liquidationPx),
  };
  return {
    entryPrice: entryValid ? i.entryPx : 0,
    markPrice: markValid ? mark : 0,
    liqPrice: availability.liquidation ? i.liquidationPx : 0,
    margin: marginValid ? i.marginUsed : 0,
    unrealizedPnl: pnl,
    unrealizedPnlPercent: roi,
    posValueUsd: markValid && hasSize ? size * mark :
      Number.isFinite(i.snapshotPositionValue) ? Math.abs(i.snapshotPositionValue) : NaN,
    marginUsedNum: i.marginUsed,
    availability,
  };
}

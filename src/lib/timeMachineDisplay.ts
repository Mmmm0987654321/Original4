/**
 * Format a historical cryptocurrency entry/exit price without rounding tiny
 * tokens to zero. Kept as a tested pure helper so missing JSX references fail
 * CI tests before deployment.
 */
export function fmtPrice(value:number):string {
  if(!Number.isFinite(value))return "—";
  const abs=Math.abs(value);
  if(abs>0&&abs<1e-10)return value.toExponential(4);
  const precision=abs<1e-6?12:abs<0.01?10:abs<1?8:abs<100?6:2;
  return value.toLocaleString("en-US",{maximumFractionDigits:precision});
}

/** Only confirmed Hyperliquid fills of HideDex-submitted order IDs are counted.
 * Browser-local and wallet-scoped: no extra API, server or signup data.
 * Old orders, another site's trades and unfilled orders never add volume.
 */
const SINCE=1791895675000; // 13 Oct 2026 18:17:55 IST
const KEY="hidedex_order_ids_v1:";
const MAX=4000;
function validWallet(s:string){return /^0x[0-9a-f]{40}$/.test(s);}
function validId(v:unknown):string|null{
  if(typeof v!=="number"&&typeof v!=="string")return null;
  const s=String(v);return /^\d{1,20}$/.test(s)&&s!=="0"?s:null;
}
function known(wallet:string):string[]{
  if(typeof window==="undefined"||!validWallet(wallet))return [];
  try{
    const raw=localStorage.getItem(KEY+wallet);
    const values:unknown=raw?JSON.parse(raw):[];
    if(!Array.isArray(values))return [];
    return values.map(validId).filter((v):v is string=>v!==null).slice(-MAX);
  }catch{return [];}
}
/** This never throws into trading. Only Hyperliquid-accepted order IDs qualify. */
export function recordHideDexOrderResult(walletAddress:string,result:unknown):void{
  if(typeof window==="undefined"||Date.now()<SINCE)return;
  const wallet=String(walletAddress??"").trim().toLowerCase();
  if(!validWallet(wallet))return;
  try{
    const r=result as any;
    if(r?.status==="err")return;
    const statuses:unknown=r?.response?.data?.statuses??r?.data?.statuses;
    if(!Array.isArray(statuses))return;
    const newIds=statuses.map((s:any)=>validId(s?.filled?.oid??s?.resting?.oid))
      .filter((v):v is string=>v!==null);
    if(!newIds.length)return;
    localStorage.setItem(KEY+wallet,JSON.stringify([...new Set([...known(wallet),...newIds])].slice(-MAX)));
  }catch{/* Tracking never alters real-money execution. */}
}
export function filterHideDexFills<T extends {oid?:unknown;time?:unknown;timestamp?:unknown;px?:unknown;sz?:unknown;tid?:unknown;hash?:unknown}>(fills:readonly T[],walletAddress:string):T[]{
  if(!Array.isArray(fills))return [];
  const ids=new Set(known(String(walletAddress??"").trim().toLowerCase()));
  if(!ids.size)return [];
  const seen=new Set<string>();
  return fills.filter(f=>{
    const oid=validId(f?.oid), time=Number(f?.time??f?.timestamp);
    const px=Number(f?.px), sz=Number(f?.sz);
    if(!oid||!ids.has(oid)||!Number.isFinite(time)||time<SINCE||
       !Number.isFinite(px)||px<=0||!Number.isFinite(sz)||sz<=0)return false;
    const uniq=f.tid!=null?"tid:"+String(f.tid):[oid,time,px,sz,String(f.hash??"")].join(":");
    if(seen.has(uniq))return false;
    seen.add(uniq);return true;
  });
}

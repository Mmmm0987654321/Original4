/**
 * Read-only Hyperliquid candle adapter for the optional chart.
 * No wallet access, order signing or trade execution.
 * VibeChart bars are milliseconds, history query ranges are seconds.
 */
import type {
  Datafeed, Bar, SymbolInfo, PeriodParams, ResolutionString,
  HistoryCallback, ErrorCallback, SubscribeBarsCallback,
  SearchSymbolsCallback, ResolveCallback, OnReadyCallback,
} from "vibechart";

const INFO = "https://api.hyperliquid.xyz/info";
const STREAM = "wss://api.hyperliquid.xyz/ws";
const RESOLUTIONS: Record<string,string> = {
  "1":"1m","3":"3m","5":"5m","15":"15m","30":"30m",
  "60":"1h","120":"2h","240":"4h","480":"8h","720":"12h",
  "1D":"1d","3D":"3d","1W":"1w","1M":"1M",
};
const INTERVAL_MS: Record<string,number> = {
  "1m":60000,"3m":180000,"5m":300000,"15m":900000,"30m":1800000,
  "1h":3600000,"2h":7200000,"4h":14400000,"8h":28800000,
  "12h":43200000,"1d":86400000,"3d":259200000,"1w":604800000,"1M":2592000000,
};
type CandleResponse = { t?:number|string; o?:number|string; h?:number|string; l?:number|string; c?:number|string; v?:number|string; s?:string; i?:string };
function validMarket(coin:string):boolean {
  return coin.length>0 && coin.length<=80 && (/^[a-zA-Z0-9:_-]+$/.test(coin) || /^@[0-9]{1,6}$/.test(coin) || coin==="PURR/USDC");
}
function barFrom(row:CandleResponse):Bar|null {
  const bar={time:Number(row?.t),open:Number(row?.o),high:Number(row?.h),low:Number(row?.l),close:Number(row?.c),volume:Number(row?.v)};
  if(!Object.values(bar).every(Number.isFinite) || bar.time<=0 || bar.high<bar.low || bar.open<=0 || bar.close<=0)return null;
  return bar;
}
export class VibeMarketDatafeed implements Datafeed {
  readonly coin:string;
  readonly display:string;
  readonly referencePrice:number|null;
  readonly pricePrecision:number;
  private stopped=false;
  private sockets=new Map<string,()=>void>();
  private onFailure:(message:string)=>void;
  constructor(coin:string,onFailure:(message:string)=>void,displaySymbol?:string,referencePrice?:number|null) {
    if(!validMarket(coin))throw Error("Unsupported chart market");
    this.coin=coin;
    this.display=(displaySymbol||coin.split(":").at(-1)||coin).replace(/[-/]?(USDC|USD|PERP)$/i,"").toUpperCase();
    this.referencePrice=typeof referencePrice==="number"&&Number.isFinite(referencePrice)&&referencePrice>0?referencePrice:null;
    const p=this.referencePrice;
    this.pricePrecision=p!==null?(p>=10000?2:p>=100?2:p>=1?4:p>=0.01?6:8):/^(BTC|WBTC|UBTC)$/i.test(this.display)?2:5;
    this.onFailure=onFailure;
  }
  onReady(callback:OnReadyCallback):void {
    queueMicrotask(()=>callback({
      supported_resolutions:Object.keys(RESOLUTIONS),
      supports_marks:false,supports_timescale_marks:false,supports_time:true,
      exchanges:[{value:"HIDEDEX",name:"HideDex",desc:"Perpetual markets"}],
      symbols_types:[{name:"Perpetual",value:"crypto"}],
    }));
  }
  searchSymbols(search:string,_exchange:string,_type:string,callback:SearchSymbolsCallback):void {
    const query=String(search||"").trim().toUpperCase();
    callback(this.display.includes(query)?[{symbol:this.coin,full_name:"HIDEDEX:"+this.coin,description:this.display+"/USDC perpetual",exchange:"HIDEDEX",ticker:this.coin,type:"crypto"}]:[]);
  }
  resolveSymbol(request:string,onResolve:ResolveCallback,onError:ErrorCallback):void {
    const normalized=String(request||"").replace(/^HIDEDEX:/i,"");
    if(normalized!==this.coin && normalized!==this.display){onError("Use the HideDex market selector to change the trading market.");return}
    const info:SymbolInfo={
      name:this.display,ticker:this.coin,full_name:"HIDEDEX:"+this.display,description:this.display+"/USDC Market",
      type:"crypto",session:"24x7",timezone:"Etc/UTC",exchange:"HIDEDEX",listed_exchange:"HIDEDEX",
      pricescale:Math.pow(10,this.pricePrecision),minmov:1,volume_precision:4,has_intraday:true,has_daily:true,
      has_weekly_and_monthly:true,supported_resolutions:Object.keys(RESOLUTIONS),
      data_status:"streaming",currency_code:"USDC",
    };
    onResolve(info);
  }
  async getBars(info:SymbolInfo,resolution:ResolutionString,period:PeriodParams,onResult:HistoryCallback,onError:ErrorCallback):Promise<void> {
    if(this.stopped)return;
    try{
      const interval=RESOLUTIONS[resolution];
      if(!interval)throw Error("Unsupported timeframe");
      const end=Math.min(Date.now()+INTERVAL_MS[interval],Math.trunc((period.to||Math.floor(Date.now()/1000))*1000));
      const count=Math.max(250,Math.min(1200,Number(period.countBack)||400));
      const timeFrom=Number.isFinite(period.from)?period.from*1000:end-count*INTERVAL_MS[interval];
      const start=Math.max(0,Math.min(timeFrom,end-count*INTERVAL_MS[interval],end-INTERVAL_MS[interval]));
      const response=await fetch(INFO,{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({type:"candleSnapshot",req:{coin:this.coin,interval,startTime:start,endTime:end}}),
      });
      if(!response.ok)throw Error("Candle history request failed ("+response.status+")");
      const body:unknown=await response.json();
      if(!Array.isArray(body))throw Error("Invalid candle history");
      const bars=(body as CandleResponse[]).map(barFrom).filter((bar):bar is Bar=>!!bar).sort((a,b)=>a.time-b.time);
      const unique=bars.filter((bar,i)=>i===0 || bar.time!==bars[i-1].time);
      if(this.stopped)return;
      onResult(unique,{noData:unique.length===0});
      // An empty historical window (especially All / 1M / old dates) is normal.
      // VibeChart uses noData to stop fetching older windows. Never report it
      // as a permanently unsupported market or disable the Advanced engine.
    }catch(err){
      if(this.stopped)return;
      const message=err instanceof Error?err.message:"Candle history unavailable";
      this.onFailure(message);
      onError(message);
    }
  }
  subscribeBars(info:SymbolInfo,resolution:ResolutionString,onTick:SubscribeBarsCallback,guid:string,_onResetCacheNeeded:()=>void):void {
    this.unsubscribeBars(guid);
    const interval=RESOLUTIONS[resolution];
    if(!interval||this.stopped)return;
    let socket:WebSocket|null=null;
    let retryId:ReturnType<typeof setTimeout>|undefined;
    let attempts=0,closed=false;
    const connect=()=>{
      if(closed||this.stopped)return;
      try{
        socket=new WebSocket(STREAM);
        socket.addEventListener("open",()=>{
          if(closed||this.stopped)return;
          attempts=0;
          socket?.send(JSON.stringify({method:"subscribe",subscription:{type:"candle",coin:this.coin,interval}}));
        });
        socket.addEventListener("message",event=>{
          try{
            const msg:unknown=JSON.parse(String(event.data));
            if(!msg||typeof msg!=="object"||!("channel" in msg)||(msg as {channel:string}).channel!=="candle")return;
            if(!("data" in msg))return;
            const data=msg.data;
            const rows=Array.isArray(data)?data:[data];
            for(const raw of rows){
              const row=raw as CandleResponse;
              if(row?.s && row.s!==this.coin)continue;
              if(row?.i && row.i!==interval)continue;
              const bar=barFrom(row);
              if(bar)onTick(bar);
            }
          }catch{/* Ignore malformed public market stream events. */}
        });
        socket.addEventListener("close",()=>{
          if(closed||this.stopped)return;
          attempts++;
          retryId=setTimeout(connect,Math.min(20000,1000*Math.pow(2,Math.min(attempts,5))));
        });
      }catch{
        if(!closed&&!this.stopped)retryId=setTimeout(connect,3000);
      }
    };
    connect();
    this.sockets.set(guid,()=>{
      closed=true;
      if(retryId)clearTimeout(retryId);
      try{socket?.close()}catch{}
    });
  }
  unsubscribeBars(guid:string):void{
    this.sockets.get(guid)?.();
    this.sockets.delete(guid);
  }
  getServerTime(callback:(time:number)=>void):void {callback(Math.floor(Date.now()/1000))}
  destroy():void {
    this.stopped=true;
    for(const stop of this.sockets.values())stop();
    this.sockets.clear();
  }
}

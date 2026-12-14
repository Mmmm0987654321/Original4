// Chart comparison lab — read-only Hyperliquid market data. No trading keys, orders or wallets.
const INFO_URL = 'https://api.hyperliquid.xyz/info';
const WS_URL = 'wss://api.hyperliquid.xyz/ws';
const RESOLUTIONS = Object.freeze({
  '1':'1m','3':'3m','5':'5m','15':'15m','30':'30m',
  '60':'1h','120':'2h','240':'4h','480':'8h','720':'12h',
  '1D':'1d','3D':'3d','1W':'1w','1M':'1M',
});
const INTERVAL_MS = Object.freeze({
  '1m':60000,'3m':180000,'5m':300000,'15m':900000,
  '30m':1800000,'1h':3600000,'2h':7200000,'4h':14400000,
  '8h':28800000,'12h':43200000,'1d':86400000,
  '3d':259200000,'1w':604800000,'1M':2592000000,
});
const ASSETS = ['BTC','ETH','SOL','HYPE','XRP','DOGE','AVAX','LINK','SUI','BNB','LTC','AAVE','ARB','OP','PEPE','WIF'];
const assetName = value => String(value || '').toUpperCase().replace(/^HYPERLIQUID:/,'').replace(/[-/](USDC|USD|PERP)$/,'').replace(/[^A-Z0-9:_]/g,'').slice(0,24);
const msFor = interval => INTERVAL_MS[interval] || 3600000;
export function intervalForResolution(r) {
  const key=String(r||'60').toUpperCase();
  const out=RESOLUTIONS[key];
  if(!out) throw Error('Unsupported Hyperliquid timeframe: '+String(r));
  return out;
}
export function convertCandle(x) {
  if(!x || !Number.isFinite(Number(x.t))) return null;
  const bar={time:Number(x.t),open:Number(x.o),high:Number(x.h),low:Number(x.l),close:Number(x.c),volume:Number(x.v)};
  return Object.values(bar).every(Number.isFinite)&&bar.high>=bar.low&&bar.open>0&&bar.close>0?bar:null;
}
export async function fetchHLCandles(coin='BTC',interval='1h',{startTime,endTime,count=400,signal}={}) {
  if(!INTERVAL_MS[interval]) throw Error('Unsupported Hyperliquid timeframe: '+interval);
  const end=Math.min(Math.trunc(endTime??Date.now()),Date.now()+msFor(interval));
  const requestedStart=startTime===undefined?end-msFor(interval)*Math.min(count+4,1500):Math.trunc(startTime);
  const start=Math.max(0,Math.max(requestedStart,end-msFor(interval)*1500));
  const response=await fetch(INFO_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    type:'candleSnapshot',req:{coin:assetName(coin),interval,startTime:start,endTime:end}
  }),signal});
  if(!response.ok)throw Error('Hyperliquid candles HTTP '+response.status);
  const body=await response.json();
  if(!Array.isArray(body))throw Error('Hyperliquid returned invalid candle history');
  const bars=body.map(convertCandle).filter(Boolean).sort((a,b)=>a.time-b.time);
  return bars.filter((bar,i)=>i===0||bar.time!==bars[i-1].time);
}
export function subscribeHLCandles(coin,interval,onBar,onState=()=>{}) {
  const product=assetName(coin);
  if(!INTERVAL_MS[interval])throw Error('Unsupported stream timeframe');
  let stopped=false,socket=null,retry=0,retryTimer=0;
  const connect=()=>{
    if(stopped)return;
    try {
      socket=new WebSocket(WS_URL);
      onState('connecting');
      socket.addEventListener('open',()=>{
        if(stopped)return;retry=0;
        socket.send(JSON.stringify({method:'subscribe',subscription:{type:'candle',coin:product,interval}}));
        onState('streaming');
      });
      socket.addEventListener('message',event=>{
        try {
          const msg=JSON.parse(event.data);
          if(msg.channel!=='candle')return;
          const rows=Array.isArray(msg.data)?msg.data:[msg.data];
          for(const row of rows){
            if(row?.s && assetName(row.s)!==product)continue;
            if(row?.i && row.i!==interval)continue;
            const bar=convertCandle(row);
            if(bar)onBar(bar);
          }
        }catch(e){onState('stream-data-error')}
      });
      socket.addEventListener('close',()=>{
        if(stopped)return;
        onState('reconnecting');retry++;
        retryTimer=setTimeout(connect,Math.min(20000,Math.pow(2,Math.min(retry,5))*1000));
      });
      socket.addEventListener('error',()=>onState('connection-error'));
    } catch(e) {
      onState('connection-error');retry++;
      retryTimer=setTimeout(connect,Math.min(20000,Math.pow(2,Math.min(retry,5))*1000));
    }
  };
  connect();
  return ()=>{stopped=true;clearTimeout(retryTimer);if(socket){try{socket.close()}catch{}}};
}
export class HyperliquidDatafeed {
  constructor(onStatus=()=>{}) {
    this.onStatus=onStatus;
    this.subs=new Map();
    this.activeCoin='BTC';
    this.destroyed=false;
  }
  onReady(cb) {queueMicrotask(()=>cb({
    supported_resolutions:Object.keys(RESOLUTIONS),
    supports_marks:false,supports_timescale_marks:false,supports_time:true,
    exchanges:[{value:'HYPERLIQUID',name:'Hyperliquid',desc:'Hyperliquid perpetuals'}],
    symbols_types:[{name:'Crypto perpetual',value:'crypto'}]
  }));}
  searchSymbols(input,exchange,_type,cb) {
    const q=String(input||'').toUpperCase().trim();
    cb(ASSETS.filter(a=>a.includes(q)&&(!exchange||exchange==='HYPERLIQUID'))
      .map(a=>({symbol:a,full_name:'HYPERLIQUID:'+a,description:a+'/USDC Perpetual',exchange:'HYPERLIQUID',ticker:a,type:'crypto'})));
  }
  resolveSymbol(request,onResolve,onError) {
    const coin=assetName(request);
    if(!coin || !ASSETS.includes(coin)){onError('Symbol unavailable in this demo: '+request);return}
    this.activeCoin=coin;
    onResolve({
      name:coin,ticker:coin,full_name:'HYPERLIQUID:'+coin,
      description:coin+'/USDC Perpetual',type:'crypto',
      session:'24x7',timezone:'Etc/UTC',
      exchange:'HYPERLIQUID',listed_exchange:'HYPERLIQUID',
      minmov:1,pricescale:coin==='PEPE'?100000000:1000,
      volume_precision:3,has_intraday:true,has_daily:true,has_weekly_and_monthly:true,
      supported_resolutions:Object.keys(RESOLUTIONS),data_status:'streaming',currency_code:'USDC'
    });
  }
  async getBars(info,resolution,period,onResult,onError) {
    try {
      const interval=intervalForResolution(resolution);
      const end=Math.min(Date.now()+msFor(interval),Math.trunc((period.to||Math.floor(Date.now()/1000))*1000));
      const wanted=Math.max(200,Math.min(1200,Number(period.countBack)||350));
      const startFrom=Number.isFinite(period.from)?period.from*1000:end-wanted*msFor(interval);
      const start=Math.min(startFrom,end-wanted*msFor(interval));
      const bars=await fetchHLCandles(info.name,interval,{startTime:start,endTime:end});
      if(this.destroyed)return;
      if(bars.length)this.onStatus('history',info.name+' '+interval+' · '+bars.length+' real candles');
      onResult(bars,{noData:bars.length===0});
    }catch(e){
      if(this.destroyed)return;
      this.onStatus('error',String(e.message||e));
      onError(String(e.message||e));
    }
  }
  subscribeBars(info,resolution,onTick,guid) {
    this.unsubscribeBars(guid);
    try {
      const interval=intervalForResolution(resolution);
      const stop=subscribeHLCandles(info.name,interval,onTick,state=>this.onStatus(state,info.name+' '+interval));
      this.subs.set(guid,stop);
    }catch(e){this.onStatus('error',String(e.message||e))}
  }
  unsubscribeBars(guid) {
    const stop=this.subs.get(guid);
    if(stop){stop();this.subs.delete(guid)}
  }
  getServerTime(cb){cb(Math.floor(Date.now()/1000))}
  destroy(){this.destroyed=true;for(const stop of this.subs.values())stop();this.subs.clear()}
}

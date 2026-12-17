import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  normalizeHyperliquidActivity,mergeHyperliquidActivity,hyperliquidExplorerUrl,
  fetchHyperliquidActivityWindow
} from "../src/lib/hyperliquidActivity";

const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const account="0x"+"a".repeat(40);
const other="0x"+"b".repeat(40);
const hash="0x"+"c".repeat(64);
const t=Date.UTC(2026,11,1,0,0,0);
const e=(time:number,delta:Record<string,unknown>,h=hash)=>({time,hash:h,delta});
const nonFunding=[
  e(t,{type:"deposit",usdc:"125.000000"}),
  e(t+1000,{type:"withdraw",usdc:"15",fee:"1"}),
  e(t+2000,{type:"internalTransfer",usdc:"11",user:account,destination:other,fee:"0"}),
  e(t+3000,{type:"internalTransfer",usdc:"9",user:other,destination:account,fee:"0"}),
  e(t+4000,{type:"spotTransfer",token:"USDC:0",amount:"3",user:account,destination:other,fee:"0"}),
  e(t+5000,{type:"accountClassTransfer",usdc:"10",toPerp:true}),
  e(t+6000,{type:"unrecognized_event",usdc:"123"}),
  e(t,{type:"deposit",usdc:"125.000000"}), // overlap must deduplicate
];
const funding=[
  e(t+7000,{type:"funding",coin:"BTC",usdc:"-1.25",fundingRate:"0.00005",szi:"0.5"}),
  e(t+8000,{type:"funding",coin:"ETH",usdc:"0.25",fundingRate:"-0.00003",szi:"2"}),
];
const rows=normalizeHyperliquidActivity(nonFunding,funding,account);
assert.equal(rows.length,8,"Only recognized, unique events are rendered");
assert.equal(rows[0].kind,"FUNDING");
assert.equal(rows[0].label,"Funding received");
assert.equal(rows[1].label,"Funding paid");
assert.equal(rows[1].fundingRate,"0.00005");
assert.equal(rows.find(r=>r.kind==="DEPOSIT")?.from,null,"Never invent source-chain sender");
assert.equal(rows.find(r=>r.kind==="DEPOSIT")?.to,null,"Never invent source-chain receiver");
assert.equal(rows.find(r=>r.kind==="DEPOSIT")?.accountWallet,account,
  "Credited Hyperliquid wallet must be the queried account, not the assumed source-chain sender");
assert.equal(rows.find(r=>r.kind==="WITHDRAWAL")?.accountWallet,account,
  "Debited Hyperliquid wallet must be the queried account");
assert.equal(rows.find(r=>r.kind==="WITHDRAWAL")?.fee,"1","Show reported fee only");
assert.equal(rows.find(r=>r.label==="Spot / Perp transfer")?.fromAccount,"Hyperliquid Spot");
assert.equal(rows.find(r=>r.label==="Spot / Perp transfer")?.toAccount,"Hyperliquid Perpetual");
assert.equal(rows.find(r=>r.label==="Spot transfer")?.asset,"USDC");
assert.equal(rows.find(r=>r.label==="Spot transfer")?.direction,"OUT");
assert.equal(rows.filter(r=>r.label==="Internal transfer"&&r.direction==="IN").length,1);
assert.equal(rows.filter(r=>r.label==="Internal transfer"&&r.direction==="OUT").length,1);
assert.equal(mergeHyperliquidActivity(rows,rows).length,rows.length);
assert.equal(hyperliquidExplorerUrl(hash),"https://app.hyperliquid.xyz/explorer/tx/"+hash);
assert.equal(hyperliquidExplorerUrl("not-a-valid-hash"),null);
assert.equal(normalizeHyperliquidActivity([{time:t,hash:"INVALID",delta:{type:"deposit",usdc:"4"}}],[],account)[0].hash,null);

const many=Array.from({length:600},(_,i)=>e(t+i*10,{type:"deposit",usdc:String(i+1)}));
let calls=0;
const range=await fetchHyperliquidActivityWindow(
  async(s,end)=>{calls++;return many.filter(v=>v.time>=s&&v.time<=end).slice(0,500);},
  async()=>[],
  t,t+6000
);
assert.equal(range.nonFunding.length,600,"Dense API responses must be split, not truncate silently");
assert.ok(calls>1,"Dense history uses time-range pagination");
assert.equal(range.truncated,false);
assert.equal(range.ledgerError,null);
const partial=await fetchHyperliquidActivityWindow(
  async()=>many.slice(0,500),async()=>[],t,t+6000,1
);
assert.equal(partial.truncated,true,"API budget truncation must be visible");
const failed=await fetchHyperliquidActivityWindow(async()=>[nonFunding[0]],async()=>{throw Error("rate-limited");},t,t+6000);
assert.equal(failed.nonFunding.length,1,"One failed endpoint must not erase verified records");
assert.match(failed.fundingError||"",/rate-limited/);
await assert.rejects(fetchHyperliquidActivityWindow(async()=>[],async()=>[],t+1,t),/Invalid transaction history date range/);

const portfolio=read("src/components/dashboard/PortfolioPanel.tsx");
const analytics=read("src/components/dashboard/AnalyticsPanel.tsx");
const app=read("src/App.tsx");
const shell=read("src/components/dashboard/HideDexHyperliquidActivity.tsx");
const tabs=read("src/components/trading/TradingDashboardTabs.tsx");
const trades=read("src/components/trading/HideDexTradeHistory.tsx");
assert.ok(portfolio.includes("HideDexHyperliquidActivity"));
assert.ok(portfolio.includes("seedLedger={hlLedger}"));
assert.ok(!portfolio.includes("seedFunding={fundingHistory}"),"Funding data must not be duplicated in Funds.");
assert.ok(app.includes("fundingHistory={userFundingData}")&&app.includes("return tx.hash;"));
assert.ok(!portfolio.includes("fundsCutoffActive")&&!portfolio.includes("HIDEDEX_FUNDS_ACTIVITY_START_MS"),
  "Hyperliquid Funds must not reset historical performance at October 2026");
assert.ok(portfolio.includes("disableFundsActivityCutoff"));
assert.ok(analytics.includes("disableFundsActivityCutoff = false"),
  "Shared charts for Lighter and Aster must retain original defaults");
assert.ok(portfolio.includes("const MIN_DEPOSIT_USDC = 6;"));
assert.ok(portfolio.includes("const MIN_WITHDRAWAL_USDC = 6;"));
assert.ok(portfolio.includes("const WITHDRAWAL_FEE_USDC = 1;"));
assert.ok(portfolio.includes('deposit fee="0.00 USDC"'));
assert.ok(portfolio.includes("Number(amount)<MIN_WITHDRAWAL_USDC"));
assert.ok(portfolio.includes("parseFloat(amount)<MIN_DEPOSIT_USDC"));
assert.ok(portfolio.includes("confirmedArbitrumDeposit?.wallet === walletAddress.toLowerCase()"),
  "Receipt from one wallet must never appear to a different wallet");
assert.ok(shell.includes('role="dialog"')&&shell.includes("Close transaction details"));
assert.ok(!shell.includes("Open Hyperliquid Explorer"),"Never send HideDex users to the competitor exchange.");
assert.ok(!shell.includes("app.hyperliquid.xyz"),"No external Hyperliquid app links in transaction drawer.");
assert.ok(!shell.includes('key:"FUNDING"'),"Funding payments belong to the trading-tab funding ledger.");
assert.ok(shell.includes('hyperliquidReceiptFlow(row)')&&shell.includes("Your Hyperliquid account"),
  "Use account-wallet context in a compact From/To receipt.");
assert.ok(shell.includes("Copy ")&&shell.includes("Search transaction history"));
assert.ok(shell.includes("Load earlier 30 days")&&shell.includes("Export CSV"));
assert.ok(shell.includes("Never allow wallet/provider data to execute spreadsheet formulae."));
assert.ok(shell.includes("bg-brand-bg")&&shell.includes("bg-brand-surface")&&shell.includes("text-brand-text"),
  "Dialog must follow live theme tokens");
assert.ok(tabs.includes('showFundingHistory={true}')&&tabs.includes('f?.delta?.usdc'));
assert.ok(tabs.includes('f?.delta?.coin')&&tabs.includes('f?.delta?.fundingRate'));
assert.ok(!tabs.includes('showFundingHistory={false}'),"Do not hide Hyperliquid funding history");
assert.ok(trades.includes("paginate?visibleCount:15")&&tabs.includes("paginate"),
  "Hyperliquid trade history must have progressive access to older loaded rows");
console.log("Hyperliquid activity PASS: real-data mappings, sender/receiver provenance, fee and amount safeguards, 500-row paging, privacy scope and theme.");

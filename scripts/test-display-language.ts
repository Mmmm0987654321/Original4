/**
 * Source-level guard for HideDex's English-only product UI.
 * Technical API URLs, library identifiers and truthful legal/protocol
 * disclosures remain untouched; this checks the customer-facing surfaces.
 */
import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
const src=(p:string)=>readFileSync(p,"utf8");
const root=process.cwd();
const uiPaths=[
  "src/App.tsx",
  "src/components/dashboard/PortfolioPanel.tsx",
  "src/components/dashboard/HideDexHyperliquidActivity.tsx",
  "src/components/dashboard/TimeMachinePanel.tsx",
  "src/components/trading/AsterVenueAdapter.tsx",
  "src/components/trading/LighterMarketPreview.tsx",
  "src/lib/timeMachine.ts",
  "src/lib/timeMachineCoinbase.ts",
  "src/lib/hyperliquidActivity.ts",
  "src/lib/appKitConfig.ts",
  "src/lib/chartTradingSafety.ts",
  "src/lib/api.ts",
  "public/hidedex-route-metadata.js",
];
function scanFiles(directory:string):string[]{
  return readdirSync(directory,{withFileTypes:true}).flatMap(item=>{
    const path=join(directory,item.name);
    return item.isDirectory()?scanFiles(path):/\.(?:tsx?|mjs|js|html|css)$/.test(item.name)?[path]:[];
  });
}
const siteSources=[...scanFiles(join(root,"src")),...scanFiles(join(root,"public")),join(root,"index.html")];
for(const path of siteSources){
  const text=src(path);
  assert.ok(!/[\u0900-\u097F]/.test(text),"Devanagari text found: "+path);
}
const tm=src("src/components/dashboard/TimeMachinePanel.tsx");
assert.ok(!/\b(?:hinglish|hindi|uiLang|tm-language|hidedex_tm_language)\b/i.test(tm),
  "Time Machine must be English-only, without persisted Hindi/Hinglish selection.");
const route=src("public/hidedex-route-metadata.js");
assert.ok(!/Hyperliquid/i.test(route),"Public route SEO must use HideDex brand.");
const kit=src("src/lib/appKitConfig.ts");
assert.ok(kit.includes('description: "HideDex spot and perpetual trading workspace"'),
  "Wallet connector must show HideDex, not the execution provider.");
const phrases=[
  "Your Hyperliquid account",
  "Hyperliquid · Deposits",
  "Hyperliquid account data failed",
  "Withdrawal request submitted to Hyperliquid",
  "Hyperliquid credit appears separately",
  "Loading Hyperliquid records",
  "Copy Hyperliquid ledger hash",
  "Refresh Hyperliquid history",
  "Open Hyperliquid Explorer",
  "Lighter market API unavailable: {marketError}. Hyperliquid",
  "never sends funds to Hyperliquid",
  "A verified Hyperliquid market ID is required",
  "Hyperliquid spot and perpetual trading interface",
];
const uiText=uiPaths.map(src).join("\n");
for(const phrase of phrases)
  assert.ok(!uiText.includes(phrase),"Provider branding leaked in customer-facing UI: "+phrase);
const activity=src("src/lib/hyperliquidActivity.ts");
assert.ok(activity.includes('fromAccount = delta.toPerp === true ? "Spot account" : "Perpetual account"'),
  "Spot/Perpetual transfers must remain accurately distinguished.");
const legal=src("src/components/dashboard/PublicInfoPage.tsx");
assert.ok(legal.includes("HideDex does <strong>not</strong> claim to operate an independent matching engine"),
  "Do not misrepresent the platform as an independent exchange.");
assert.ok(legal.includes("Hyperliquid mainnet")&&legal.includes('section === "terms"'),
  "Trading protocol disclosures must remain available in legal and API documentation.");
console.log("English-only HideDex UI and truthful integration disclosure guard PASS.");

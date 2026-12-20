import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {privateKeyToAccount} from "viem/accounts";
import {isAgentKeyPairConsistent,isAgentAuthorizedForWallet} from "../src/lib/tradingAgentIdentity";

const key=("0x"+"0".repeat(63)+"1") as any;
const address=privateKeyToAccount(key).address;
const wrong="0x"+"1".repeat(40);
assert.equal(isAgentKeyPairConsistent(key,address),true);
assert.equal(isAgentKeyPairConsistent(key,address.toUpperCase().replace("0X","0x")),true);
assert.equal(isAgentKeyPairConsistent(key,wrong),false);
assert.equal(isAgentKeyPairConsistent(null,address),false);
assert.equal(isAgentKeyPairConsistent(key,null),false);
assert.equal(isAgentKeyPairConsistent("0xbad",address),false);
const now=Date.now();
assert.equal(isAgentAuthorizedForWallet(address,[{address,validUntil:now+100000}],now),true);
assert.equal(isAgentAuthorizedForWallet(address,[{address:address.toLowerCase(),validUntil:null}],now),true);
assert.equal(isAgentAuthorizedForWallet(address,[{address,validUntil:now-1}],now),false);
assert.equal(isAgentAuthorizedForWallet(address,[{address,validUntil:NaN}],now),false);
assert.equal(isAgentAuthorizedForWallet(address,[{address:wrong,validUntil:null}],now),false);
assert.equal(isAgentAuthorizedForWallet(address,[],now),false);
const read=(path:string)=>readFileSync(path,"utf8");
const engine=read("src/lib/hyperliquid.ts");
const app=read("src/App.tsx");
const bootstrap=read("src/mountApp.tsx");
const preferences=read("src/components/trading/TradingPreferencesModal.tsx");
assert.ok(bootstrap.includes("let themeId = 'light';")&&
  bootstrap.includes("themeId = saved;")&&
  !bootstrap.includes("saved === 'cosmic-slate'"),
 "Default new visitors to white-blue Light without overwriting saved user themes.");
assert.ok(app.includes('let savedTheme: "dark" | "light" = "light"')&&
  app.includes('localStorage.getItem("pref_theme_id") || "light"')&&
  preferences.includes('setSelectedThemeId("light")'),
 "All first-run theme defaults must agree on Light.");
assert.ok(app.includes('const RedesignedTerminal = React.lazy')&&
  app.includes('const MarketsPanel = React.lazy')&&
  app.includes('const PositionTable = React.lazy'),
 "Defer heavy trading UI code until users open those screens.");
const terminal=read("src/components/trading/RedesignedTerminal.tsx");
const candles=read("api/candles/[coin].ts");
const vercel=JSON.parse(read("vercel.json"));
const referralClient=read("src/lib/hidedexReferralClient.ts");
const referralPage=read("src/components/dashboard/HideDexReferralPage.tsx");
assert.ok(referralClient.includes('token:hidedexReferralSession(address)??undefined'),
 "Public referral overview must attach an existing signed session only if available.");
assert.ok(referralClient.includes('hidedexReferralVerifyEarnings')&&
  referralClient.includes('action:"authenticate"')&&
  referralClient.includes('expiresAt:Date.now()'),
 "Commission unlock must use a fresh wallet-signed challenge and an expiring session.");
assert.ok(referralPage.includes('earningsLocked?"—":formatUSDC(value)')&&
  referralPage.includes('Verify wallet to view earnings')&&
  referralPage.includes('earningsLocked?<p className='),
 "Never display private commission or history to merely connected-wallet users.");
assert.ok(app.includes('method:"personal_sign"')&&app.includes('method:"eth_accounts"')&&
  app.includes('onVerifyEarnings={async()=>'),
 "Only verified matching wallet accounts may opt in to referral earnings.");
assert.ok(engine.includes("let agentInitialization:"));
assert.ok(engine.includes("if (storedPk !== null || storedAddr !== null)") &&
  engine.includes("if (!isAgentKeyPairConsistent(storedPk, storedAddr))"));
assert.ok(engine.includes("listHlExtraAgents(ownerAddress)") &&
  engine.includes("isAgentAuthorizedForWallet(key.agentAddress, authorized)"));
assert.ok(engine.includes("if (agentInitialization) await agentInitialization"));
assert.equal((app.match(/await loadCurrentWalletAgent\(\)/g)||[]).length,8);
assert.ok(app.includes("bulkWalletRef.current !== expectedWallet"));
assert.equal((terminal.match(/await ensureAgentKey\(walletAddress as/g)||[]).length,2);
assert.equal((terminal.match(/currentWalletRef.current !== walletAddress\?\.toLowerCase\(\)/g)||[]).length,2);
const closeStart=engine.indexOf("export async function marketCloseSpotPosition(");
const closeEnd=engine.indexOf("export async function marketClosePosition(",closeStart);
const close=engine.slice(closeStart,closeEnd);
assert.ok(close.includes("getSpotContextForMarket(universe[index],index,contexts)"));
assert.ok(close.includes("Fresh spot market price unavailable; no close order sent."));
assert.ok(!close.includes("refPx = Number.isFinite(args.referencePx"));
assert.ok(!close.includes("requireFreshMarketReference(args.referencePx"),
 "A verified quantity-based Spot Close must not be blocked by an outdated display ticker.");
assert.ok(close.includes("tif: 'FrontendMarket'")&&close.includes("r: false")&&close.includes("Math.min(args.slippageBps ?? 300, 450)"));
assert.ok(candles.includes("end-limit*INTERVAL_MS[interval]"));
assert.ok(vercel.headers.some((e:any)=>e.source==="/(.*)"));
const policy=vercel.headers.flatMap((h:any)=>h.headers).find((h:any)=>h.key==="Content-Security-Policy")?.value??"";
assert.ok(policy.includes("script-src 'self'") && !policy.includes("'unsafe-inline'") && !policy.includes("'unsafe-eval'"),
 "Block inline/eval JavaScript while allowing approved script origins.");
assert.ok(!/    <script>/.test(read("index.html")),"Executable inline JS must be moved into separately served assets.");
assert.ok(read("public/hidedex-runtime-shims.js").includes("window.__zod_globalConfig"),
  "Zod must be configured before the wallet module graph is loaded to preserve strict CSP.");

assert.ok(read("public/hidedex-route-metadata.js").includes("var routeInfo = "), "Prerender route information stays available.");

console.log("Security guardrails pass: valid legacy keys preserved; corrupt records and revoked agents blocked; wallet-switch safety, fresh Spot Close quotes, bounded public history and existing UI preserved.");

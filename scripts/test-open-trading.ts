import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import HideDexLandingPage from "../src/components/dashboard/HideDexLandingPage";
import PublicInfoPage from "../src/components/dashboard/PublicInfoPage";
import LandingPage from "../src/components/dashboard/LandingPage";

const read=(p:string)=>readFileSync(p,"utf8");
const app=read("src/App.tsx");
const sidebar=read("src/components/layout/LeftSidebar.tsx");
const points=read("src/components/dashboard/HideDexPointsHub.tsx");
const source=read("src/components/dashboard/SupportPanel.tsx");
const cfg=JSON.parse(read("vercel.json"));
const sitemap=read("public/sitemap.xml");
const routeScript=read("public/route-metadata.js");
const routeInfo=JSON.parse(routeScript.match(/var routeInfo = (\{[^\n]+\});/)![1]);
assert.ok(app.includes("const hasPerpApproval = hasTradingAccess;"),"Public Spot and Perp must not depend on registration.");
assert.ok(app.includes("perpTradingApproved={hasPerpApproval}"),"Every venue must receive publicly available trade entry.");
assert.ok(app.includes("activeTab === ActiveTab.Spot || activeTab === ActiveTab.Perp"),"Wallet trading setup must be available to Spot and Perp.");
assert.ok(!app.includes('action: "access", wallet'),"Remove legacy enrollment status lookup from trading.");
assert.ok(!app.includes("connectedAccess")&&!app.includes("showPerpAccessSheet"),"No old approval gate or join popup.");
assert.ok(!sidebar.includes('label: "Early Access"'),"Sidebar must not display retired registration.");
assert.ok(!points.includes("Join Early Access"),"Rewards must not route to enrollment.");
assert.ok(!source.includes("Early Access"),"FAQ must describe open Perpetual access.");
assert.ok(!sitemap.includes("/early-access"),"Old signup page must not be indexed in sitemap.");
assert.ok(!Object.keys(routeInfo).includes("/early-access"),"Do not prerender the retired application.");
const indexHtml=read("index.html");
assert.equal(indexHtml.split("/_vercel/insights/script.js").length-1,1,
  "Vercel Analytics client script must be present once.");
assert.ok(indexHtml.includes('src="/route-metadata.js"'),"Route metadata script must be loaded.");
assert.ok(routeScript.includes('path === "/time-machine"'),"Time Machine must have dedicated search metadata.");
for(const p of ["/",...Object.keys(routeInfo),"/time-machine"])
  assert.ok(sitemap.includes("<loc>https://www.hidedex.com"+p+"</loc>"),"Missing indexable sitemap route "+p);
assert.equal((sitemap.match(/<loc>/g)||[]).length,Object.keys(routeInfo).length+2,
  "Sitemap must include only production homepage, public informational pages, and research tool.");
assert.ok(cfg.rewrites.some((r:any)=>r.source==="/((?!api/|_vercel/).*)"),
  "Do not rewrite Vercel Analytics tracking endpoint as an application page.");
assert.ok(cfg.redirects.some((r:any)=>r.source==="/early-access"&&r.destination==="/"),"Redirect legacy bookmarks.");
assert.ok(!cfg.rewrites.some((r:any)=>r.source==="/early-access"),"No stale signup rewrite.");
const site=renderToStaticMarkup(React.createElement(HideDexLandingPage,{onLaunchApp:()=>{},onOpenPoints:()=>{}}));
assert.ok(site.includes("Start Trading")&&site.includes("Spot &amp; Perpetuals"),"Preserve public landing and trading CTA.");
assert.ok(!/Early Access|waitlist|Join Early Access/i.test(site),"Public landing must have no enrollment links.");
const intro=renderToStaticMarkup(React.createElement(LandingPage,{walletAddress:"",setActiveTab:()=>{},onVerifyLaunchApp:async()=>{}}));
assert.ok(intro.includes("Start Trading")&&!intro.includes("hidedex-ea-panel"),"No fullscreen registration popup.");
for(const section of ["docs","markets","faq","terms","privacy","about","contact"] as const){
 const html=renderToStaticMarkup(React.createElement(PublicInfoPage,{section}));
 assert.ok(!/Early Access|approved waitlist|granted Early Access/i.test(html),section+" still describes retired enrollment.");
}
for(const path of ["src/components/trading/RedesignedTerminal.tsx","src/components/trading/LighterMarketPreview.tsx","src/components/trading/AsterVenueAdapter.tsx"]){
 const text=read(path);
 assert.ok(!text.includes("requires approved Early Access"),path+" exposes outdated locked status.");
 assert.ok(text.includes("walletAddress")||text.includes("walletConnected"),"Preserve wallet-specific execution checks.");
}
const engine=read("src/lib/hyperliquid.ts");
assert.ok(engine.includes("isBuilderFeeApproved"),"Exchange builder fee check must remain present.");
console.log("Public Spot/Perp trading, no enrollment UI, safe wallet setup, and SEO redirects passed.");

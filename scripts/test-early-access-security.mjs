import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {transform} from "esbuild";
const read=p=>readFileSync(p,"utf8");
const edge=read("supabase/functions/hidedex-early-access/index.ts");
const sql=read("supabase/hidedex_security_status_sessions_and_rate_limit.sql");
const ui=read("src/components/dashboard/HideDexPointsHub.tsx");
const conf=JSON.parse(read("vercel.json"));
await transform(edge,{loader:"ts",format:"esm",target:"es2022"});
assert(!edge.includes("hidedex_security_check_quota"),"Duplicate RPC not allowed");
assert(edge.includes("hidedex_check_rate_limit"));
assert(ui.includes('nonce:challenge.nonce,signature'));
assert(sql.includes("hidedex_early_access_enrollment_challenges"));
assert(edge.includes('db.from("hidedex_early_access_enrollment_challenges")'));
assert(!edge.includes('db.from("hidedex_early_access_challenges")'));
assert(edge.includes('nonce:challenge.nonce')||edge.includes('eq("nonce",challenge.nonce)'));
assert(sql.includes("hidedex_early_access_launch_challenges"));
assert(sql.includes("nonce uuid PRIMARY KEY"));
assert(sql.includes("REVOKE ALL ON FUNCTION public.hidedex_check_rate_limit"));
const allHeaders=conf.headers.flatMap(h=>h.headers);
const enforced=allHeaders.find(h=>h.key==="Content-Security-Policy")?.value;
const report=allHeaders.find(h=>h.key==="Content-Security-Policy-Report-Only")?.value;
assert(enforced&&!enforced.includes("connect-src"));
assert(report&&report.includes("default-src")&&report.includes("connect-src"));
for(const host of ["sapi.asterdex.com","fapi.asterdex.com","sstream.asterdex.com",
 "fstream.asterdex.com","mainnet.zklighter.elliot.ai","api.exchange.coinbase.com",
 "arb1.arbitrum.io","arbitrum.llamarpc.com","ethereum-rpc.publicnode.com",
 "eth.llamarpc.com","www.google-analytics.com"])
 assert(report.includes(host),"Unlisted Report-Only CSP host: "+host);
console.log("Edge syntax, frontend contract and CSP static checks PASS.");

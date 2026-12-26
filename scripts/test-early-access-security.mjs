import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { transform } from "esbuild";
const read=(f)=>readFileSync(f,"utf8");
const edge=read("supabase/functions/hidedex-early-access/index.ts");
const sql=read("supabase/hidedex_security_status_sessions_and_rate_limit.sql");
const frontend=read("src/components/dashboard/HideDexPointsHub.tsx");
const app=read("src/App.tsx");
const privacy=read("src/lib/privacyPassword.ts");
const mount=read("src/mountApp.tsx");
const pkg=JSON.parse(read("package.json"));
const config=JSON.parse(read("vercel.json"));
await transform(edge,{loader:"ts",format:"esm",target:"es2022"});
assert.match(edge,/if\(d\.action==="status_challenge"\)/);
assert.match(edge,/if\(d\.action==="status_authenticate"\)/);
const statusStart=edge.indexOf('if(d.action==="status"){');
assert(statusStart>=0);
const statusEnd=edge.indexOf('const {data:prior,error:priorError}',statusStart);
assert(statusEnd>statusStart,"Private reads must occur after authentication");
const gate=edge.slice(statusStart,statusEnd);
for(const part of ["Signed wallet session required","token_hash","expires_at","wallet_address"])
 assert(gate.includes(part), "Status auth missing "+part);
for(const feature of ["ownerApproved","hidedex_early_access_auto_grants",
 "manual_points","referral_claimed_points","baseline_verified_at",
 "referral_token_expires_in_seconds","hidedex_security_check_quota"])
 assert(edge.includes(feature),"Lost an active Supabase Edge feature: "+feature);
assert(edge.includes("hidedex_check_rate_limit"),"Missing DB limit");
assert(sql.includes("REVOKE ALL ON FUNCTION public.hidedex_check_rate_limit"),"Rate-limit RPC must not be public");
assert(sql.includes("ENABLE ROW LEVEL SECURITY"),"RLS required");
assert(frontend.includes('action:"status_challenge"'));
assert(frontend.includes('action:"status_authenticate"'));
assert(frontend.includes('action:"status",token:session'));
assert(app.includes("onSignStatusMessage={async"));
assert(privacy.includes("migrateLegacyPrivacyPassword"));
assert(mount.includes("void migrateLegacyPrivacyPassword()"));
assert(!pkg.scripts.build.includes("dist/server.cjs"));
assert(!pkg.scripts.build.includes("--sourcemap"));
assert(config.headers.some(h=>h.headers.some(x=>x.key==="Content-Security-Policy-Report-Only" &&
 x.value.includes("default-src") && x.value.includes("connect-src"))));
console.log("Early Access Edge TypeScript syntax and source security assertions PASS.");

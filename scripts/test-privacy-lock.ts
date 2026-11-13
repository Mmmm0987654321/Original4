import assert from "node:assert/strict";
import fs from "node:fs";
const read=(name:string)=>fs.readFileSync(new URL("../"+name,import.meta.url),"utf8");
const manager=read("src/lib/TrustShieldManager.tsx");
const funds=read("src/components/dashboard/PortfolioPanel.tsx");
const gate=read("src/components/common/TrustShieldSessionGate.tsx");
const app=read("src/App.tsx");
const values=read("src/components/common/TrustShieldValue.tsx");
const positions=read("src/components/trading/PositionTable.tsx");
assert.ok(manager.includes("useState(false)")&&manager.includes("const [privacyUnlocked"));
assert.ok(manager.includes("if (!privacyUnlocked) return protectedFields.includes(key)"));
assert.ok(manager.includes("if (mode !== \"STANDARD\" && !privacyUnlocked) return"));
for(const file of [manager,funds,gate,app,values,positions]){
  assert.ok(!file.includes('localStorage.setItem("privacy_unlocked"'),"No persistent unlock flags allowed");
  assert.ok(!file.includes('sessionStorage.setItem("funds_unlocked"'),"No session storage bypass allowed");
}
assert.ok(funds.includes("const fundsUnlocked = privacyUnlocked"));
assert.ok(funds.includes("unlockPrivacySession()"));
assert.ok(!funds.includes("Forgot / Reset Password?"));
assert.ok(app.includes("!privacyUnlocked") && app.includes("<TrustShieldSessionGate />"));
assert.ok(gate.includes("verifyPrivacyPassword(password)"));
assert.ok(values.includes("!privacyUnlocked"));
assert.ok(positions.includes('isPositionsHidden ? "••"'));
console.log("Private/Anonymous: static lock and password-gate checks passed (browser E2E separately required).");

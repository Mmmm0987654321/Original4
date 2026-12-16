import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {createServer} from "node:http";
import {join,resolve,extname} from "node:path";
import {chromium} from "playwright";
const dist=resolve("dist");
const config=JSON.parse(readFileSync("vercel.json","utf8"));
const policy=config.headers.flatMap(item=>item.headers).find(item=>item.key==="Content-Security-Policy")?.value;
assert.ok(policy?.includes("script-src 'self'"));
const types={".js":"text/javascript",".css":"text/css",".html":"text/html",".json":"application/json",
".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon",
".woff":"font/woff",".woff2":"font/woff2",".txt":"text/plain"};
const srv=createServer((req,res)=>{
  const pathname=new URL(req.url||"/","http://localhost").pathname;
  let file=resolve(join(dist,decodeURIComponent(pathname)));
  if(!file.startsWith(dist+"/")&&file!==dist){res.writeHead(403);res.end();return}
  if(existsSync(file)&&extname(file)==="")file=join(file,"index.html");
  if(!existsSync(file))file=join(dist,"index.html");
  try{
    const type=types[extname(file)]||"application/octet-stream";
    res.writeHead(200,{"Content-Type":type,"Content-Security-Policy":policy,"Cache-Control":"no-store"});
    res.end(readFileSync(file));
  }catch{res.writeHead(404);res.end()}
});
await new Promise(ok=>srv.listen(4173,"127.0.0.1",ok));
const browser=await chromium.launch({headless:true});
let count=0;
try{
  for(const viewport of [{width:390,height:844},{width:1365,height:768}]){
    const page=await browser.newPage({viewport});
    const violations=[];
    await page.addInitScript(()=>{
      window.__hidedexCspViolations=[];
      document.addEventListener("securitypolicyviolation",e=>{
        window.__hidedexCspViolations.push({directive:e.violatedDirective,url:e.blockedURI,sourceFile:e.sourceFile,line:e.lineNumber,column:e.columnNumber});
      });
    });
    page.on("pageerror",error=>violations.push("page: "+error.message));
    for(const route of ["/","/docs"]){
      await page.goto("http://127.0.0.1:4173"+route,{waitUntil:"domcontentloaded",timeout:30000});
      await page.waitForTimeout(1500);
      const csp=await page.evaluate(()=>window.__hidedexCspViolations||[]);
      const scriptProblems=csp.filter(x=>x.directive.startsWith("script-src"));
      assert.deepEqual(scriptProblems,[],"Unexpected script CSP violations "+JSON.stringify(scriptProblems));
      assert.ok(await page.title(),"Missing document title "+route);
      assert.ok((await page.locator("#root").innerHTML()).length>15,"React shell missing "+route);
      count++;
    }
    // Exercise the live wallet selector UI without signing or connecting a wallet.
    // This catches Zod 3 -> 4 runtime incompatibilities that static builds miss.
    if(viewport.width>1000){
      await page.goto("http://127.0.0.1:4173/",{waitUntil:"domcontentloaded",timeout:30000});
      const openWallet=page.locator("#connect-wallet-btn");
      await openWallet.waitFor({state:"visible",timeout:20000});
      await openWallet.click();
      const external=page.getByRole("button",{name:/Connect External Wallet/i});
      await external.waitFor({state:"visible",timeout:15000});
      await external.click();
      await page.waitForTimeout(1800);
      // Reown's normal externally opened dialog is w3m-modal. appkit-modal
      // is the separate embedded variant, not the standard wallet selector.
      const modalCard=page.locator('w3m-modal [data-testid="w3m-modal-card"], appkit-modal [data-testid="w3m-modal-card"]').first();
      await modalCard.waitFor({state:"visible",timeout:10000});
      const selectorViolations=await page.evaluate(()=>window.__hidedexCspViolations||[]);
      assert.deepEqual(selectorViolations.filter(v=>v.directive.startsWith("script-src")),[],
        "Wallet selector triggered script CSP violations");
      assert.deepEqual(violations.filter(e=>/zod|reown|appkit|walletconnect|TypeError|ReferenceError/i.test(e)),[],
        "Wallet SDK runtime errors");
      count++;
    }
    const errors=violations.filter(s=>/Content Security Policy|Refused to execute script|Refused to load the script/i.test(s));
    assert.deepEqual(errors,[],"Browser script security errors");
    await page.close();
  }
  console.log("Browser smoke PASS: "+count+" viewport/route render checks with enforced script CSP.");
}finally{
  await browser.close();
  await new Promise(ok=>srv.close(ok));
}

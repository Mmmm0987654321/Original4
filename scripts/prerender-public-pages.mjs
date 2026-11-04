import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { renderToString } from 'react-dom/server';

// Render the same public React content for everyone; no bot-specific paths.
async function renderPublicPages(){
  const root=process.cwd();
  const dist=path.join(root,"dist");
  const templateFile=path.join(dist,"index.html");
  const temporary=path.join(root,".hidedex-prerender-temporary");
  const require=createRequire(import.meta.url);
  function htmlEscape(value){
    return String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;")
      .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }
  function replaceMeta(html,key,value){
    const escaped=key.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    const pattern=new RegExp(`(<meta (?:name|property)="${escaped}" content=")[^"]*(")`);
    if(!pattern.test(html))throw new Error(`Missing SEO metadata: ${key}`);
    return html.replace(pattern,(_match,before,after)=>before+htmlEscape(value)+after);
  }
  function pageHtml(template,pathname,title,description,renderedBody){
    const canonical=`https://www.hidedex.com${pathname}`;
    let html=template.replace(/<title>[\s\S]*?<\/title>/,`<title>${htmlEscape(title)}</title>`);
    html=html.replace(/(<link rel="canonical" href=")[^"]*(")/,(_m,a,b)=>a+canonical+b);
    html=replaceMeta(html,"description",description);
    html=replaceMeta(html,"og:title",title);
    html=replaceMeta(html,"og:description",description);
    html=replaceMeta(html,"og:url",canonical);
    const schema=/(<script id="hidedex-site-structured-data" type="application\/ld\+json">)([\s\S]*?)(<\/script>)/;
    html=html.replace(schema,(_match,a,json,c)=>{
      const data=JSON.parse(json);
      const page=data["@graph"]?.find(item=>item["@type"]==="WebPage");
      if(page){
        page["@id"]=`${canonical}#webpage`;
        page.url=canonical;
        page.name=title;
        page.description=description;
      }
      return a+"\n"+JSON.stringify(data,null,2).replace(/</g,"\\u003c")+"\n    "+c;
    });
    if(!html.includes('<div id="root"></div>'))throw new Error("Missing Vite root");
    return html.replace('<div id="root"></div>',`<div id="root">${renderedBody}</div>`);
  }
  try{
    fs.mkdirSync(temporary,{recursive:true});
    await build({
      entryPoints:[
        path.join(root,"src/components/dashboard/PublicInfoPage.tsx"),
        path.join(root,"src/components/dashboard/HideDexLandingPage.tsx")
      ],
      outdir:temporary,
      outExtension:{".js":".cjs"},
      bundle:true,
      platform:"node",
      format:"cjs",
      packages:"external",
      logLevel:"warning"
    });
    const PublicInfoPage=require(path.join(temporary,"PublicInfoPage.cjs")).default;
    const HideDexLandingPage=require(path.join(temporary,"HideDexLandingPage.cjs")).default;
    if(typeof PublicInfoPage!=="function"||typeof HideDexLandingPage!=="function")throw Error("SSR components not exported");
    let template=fs.readFileSync(templateFile,"utf8");
    const match=template.match(/var routeInfo = (\{[^\n]+\});/);
    if(!match)throw Error("Missing route metadata");
    const routes=JSON.parse(match[1]);
    const homeContent=`<div id="hdx-initial-workspace" role="status" aria-label="Preparing HideDex trading interface">
<style>
#hdx-initial-workspace{box-sizing:border-box;min-height:100dvh;background:#080b10;color:#dce4ef;font-family:Inter,Arial,sans-serif;font-size:14px;line-height:1.45}
#hdx-initial-workspace *,#hdx-initial-workspace *::before,#hdx-initial-workspace *::after{box-sizing:border-box}
#hdx-initial-workspace .hdx-header{height:66px;display:flex;align-items:center;gap:18px;padding:0 18px;border-bottom:1px solid #222b37;background:#0e121a}
#hdx-initial-workspace .hdx-logo{display:flex;align-items:center;gap:10px;text-decoration:none;color:#f5f7fb;font-weight:800;font-size:19px}
#hdx-initial-workspace .hdx-logo img{border-radius:7px;width:34px;height:34px;object-fit:contain;background:#fff}
#hdx-initial-workspace .hdx-header-nav{display:flex;gap:22px;margin-left:20px}
#hdx-initial-workspace .hdx-header-nav a{color:#aeb9c8;text-decoration:none;font-size:13px}
#hdx-initial-workspace .hdx-header-nav a:hover{color:#f5f7fb}
#hdx-initial-workspace main{max-width:1680px;margin:0 auto;padding:18px}
#hdx-initial-workspace h1{margin:0;font-size:19px;letter-spacing:.1px;font-weight:750;color:#f3f5f9}
#hdx-initial-workspace .hdx-note{font-size:12px;color:#a0adbf;margin:5px 0 16px;max-width:830px}
#hdx-initial-workspace .hdx-trading-grid{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(250px,.9fr);gap:12px}
#hdx-initial-workspace .hdx-panel{min-width:0;border:1px solid #253041;background:#111721;border-radius:9px;overflow:hidden}
#hdx-initial-workspace .hdx-panel-title{padding:15px 16px;border-bottom:1px solid #243041;display:flex;justify-content:space-between;align-items:center;gap:12px}
#hdx-initial-workspace .hdx-market-tabs{display:flex;gap:12px;margin-bottom:14px;font-size:13px;font-weight:650;color:#aab8ca}
#hdx-initial-workspace .hdx-market-tabs span:first-child{color:#f5f7fb;border-bottom:2px solid #d1d8e6;padding-bottom:5px}
#hdx-initial-workspace .hdx-box{border-radius:5px;background:linear-gradient(100deg,#1e2836 0%,#2b384b 42%,#1e2836 80%);background-size:220% 100%;animation:hdx-preboot-wave 1.6s ease-in-out infinite}
#hdx-initial-workspace .hdx-chart{height:330px;margin:18px 16px 16px;background:repeating-linear-gradient(0deg,transparent 0,transparent 54px,#202a38 55px),repeating-linear-gradient(90deg,transparent 0,transparent 80px,#202a38 81px);border-radius:5px;position:relative}
#hdx-initial-workspace .hdx-chart:after{content:'';position:absolute;inset:18% 12% 25% 12%;border-bottom:2px dashed #394b65;transform:skewY(-7deg)}
#hdx-initial-workspace .hdx-rows{padding:14px 16px;display:grid;gap:12px}
#hdx-initial-workspace .hdx-line{height:10px;width:100%}
#hdx-initial-workspace .hdx-gridrow{display:grid;grid-template-columns:1.1fr .8fr .8fr;gap:12px;align-items:center}
#hdx-initial-workspace .hdx-gridrow .hdx-line:last-child{width:70%;justify-self:end}
#hdx-initial-workspace .hdx-right{display:grid;gap:12px;align-content:start}
#hdx-initial-workspace .hdx-input{height:34px;margin:13px 16px;border:1px solid #2c3a4e;border-radius:6px;background:#1c2634}
#hdx-initial-workspace .hdx-action{height:38px;background:#263449;border-radius:6px;margin:15px 16px}
#hdx-initial-workspace .hdx-footer{padding-top:16px;display:flex;justify-content:space-between;align-items:center;color:#a4b1c2;font-size:12px;gap:10px;flex-wrap:wrap}
#hdx-initial-workspace .hdx-retry{visibility:hidden;animation:hdx-retry-show 0s 12s forwards;color:#cbd7e7}
#hdx-initial-workspace .hdx-retry button{cursor:pointer;color:#fff;border:1px solid #52617a;background:#202c3e;padding:7px 12px;border-radius:6px;margin-left:8px;font-size:12px}
@keyframes hdx-preboot-wave{to{background-position-x:-220%}}
@keyframes hdx-retry-show{to{visibility:visible}}
@media(max-width:700px){
#hdx-initial-workspace .hdx-header{height:58px;padding:0 12px;gap:12px}
#hdx-initial-workspace .hdx-logo{font-size:17px}
#hdx-initial-workspace .hdx-header-nav{margin-left:auto;gap:12px}
#hdx-initial-workspace .hdx-header-nav a{font-size:11px}
#hdx-initial-workspace main{padding:12px}
#hdx-initial-workspace h1{font-size:17px}
#hdx-initial-workspace .hdx-note{font-size:11px}
#hdx-initial-workspace .hdx-trading-grid{grid-template-columns:1fr}
#hdx-initial-workspace .hdx-chart{height:250px}
#hdx-initial-workspace .hdx-panel-title{padding:12px}
#hdx-initial-workspace .hdx-right{grid-template-columns:1fr 1fr}
#hdx-initial-workspace .hdx-right .hdx-panel:last-child{display:none}
#hdx-initial-workspace .hdx-rows{padding:12px;gap:10px}
}
@media(prefers-reduced-motion:reduce){#hdx-initial-workspace .hdx-box{animation:none}}
</style>
<header class="hdx-header">
  <a class="hdx-logo" href="/" aria-label="HideDex home"><img src="/IMG_20261014_171156.png" width="34" height="34" alt="" />HideDex</a>
  <nav class="hdx-header-nav" aria-label="HideDex public navigation"><a href="/introduction">Introduction</a><a href="/early-access">Early Access</a></nav>
</header>
<main>
  <h1>HideDex — Spot &amp; Perpetual Trading</h1>
  <p class="hdx-note">HideDex is a Spot and Perpetual trading workspace with live market charts, order books, trading tools and wallet-connected access. Trade freely and stay in control.</p>
  <div class="hdx-market-tabs" aria-hidden="true"><span>Markets</span><span>Spot</span><span>Perpetual</span></div>
  <div class="hdx-trading-grid" aria-hidden="true">
    <section class="hdx-panel">
      <div class="hdx-panel-title"><span class="hdx-box" style="height:13px;width:125px"></span><span class="hdx-box" style="height:13px;width:70px"></span></div>
      <div class="hdx-chart"></div>
      <div class="hdx-rows">
        <div class="hdx-gridrow"><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span></div>
        <div class="hdx-gridrow"><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span></div>
        <div class="hdx-gridrow"><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span></div>
      </div>
    </section>
    <div class="hdx-right">
      <section class="hdx-panel">
        <div class="hdx-panel-title"><span class="hdx-box" style="height:13px;width:115px"></span></div>
        <div class="hdx-rows">
          <div class="hdx-gridrow"><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span></div>
          <div class="hdx-gridrow"><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span></div>
          <div class="hdx-gridrow"><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span></div>
          <div class="hdx-gridrow"><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span></div>
          <div class="hdx-gridrow"><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span><span class="hdx-box hdx-line"></span></div>
        </div>
      </section>
      <section class="hdx-panel">
        <div class="hdx-panel-title"><span class="hdx-box" style="height:13px;width:115px"></span></div>
        <div class="hdx-input"></div><div class="hdx-input"></div><div class="hdx-action"></div>
      </section>
    </div>
  </div>
  <div class="hdx-footer">
    <span>Preparing your trading workspace securely…</span>
    <span class="hdx-retry">Taking longer than expected? <button type="button" onclick="window.location.reload()">Reload</button></span>
  </div>
</main>
</div>`;
    template=template.replace('<div id="root"></div>',`<div id="root">${homeContent}</div>`);
    fs.writeFileSync(templateFile,template);
    const fallbackTemplate=template.replace(`<div id="root">${homeContent}</div>`,'<div id="root"></div>');
    for(const [route,info] of Object.entries(routes)){
      const [label,description]=info;
      const title=`${label} | HideDex`;
      let body;
      if(route==="/introduction"){
        body=renderToString(React.createElement(HideDexLandingPage,{
          onEarlyAccess(){},onLaunchApp(){},onOpenPoints(){}
        }));
      }else{
        body=renderToString(React.createElement(PublicInfoPage,{section:route.slice(1)}));
      }
      const html=pageHtml(fallbackTemplate,route,title,description,body);
      const file=path.join(dist,route.slice(1),"index.html");
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,html);
    }
    process.stdout.write(`Prerendered homepage shell and ${Object.keys(routes).length} public routes.\n`);
  }finally{
    fs.rmSync(temporary,{recursive:true,force:true});
  }
}
await renderPublicPages();

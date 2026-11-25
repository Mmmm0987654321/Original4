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
    const routeScript=fs.readFileSync(path.join(dist,"route-metadata.js"),"utf8");
    const match=routeScript.match(/var routeInfo = (\{[^\n]+\});/);
    if(!match)throw Error("Missing route metadata");
    const routes=JSON.parse(match[1]);
    // Keep the homepage identical to the original trading app: no static
    // loading UI or imitation chart. React mounts into Vite's empty root.
    // Other public information pages remain prerendered for search engines.
    const fallbackTemplate = template;
    for(const [route,info] of Object.entries(routes)){
      const [label,description]=info;
      const title=`${label} | HideDex`;
      let body;
      if(route==="/introduction"){
        body=renderToString(React.createElement(HideDexLandingPage,{
          onLaunchApp(){},onOpenPoints(){}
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

// Single source of truth for the static site header and footer.
// Run: node scripts/site-chrome.mjs (from repository root).
// Uses sitemap inventory; preserves page-specific language alternates and game controls.
function applyChrome(html,path){
 const es=/^es\//.test(path), game=path==="arcade/comet-miner/index.html";
 const t=(en,sp)=>es?sp:en;
 const url=path==="index.html"?"/":"/"+path.replace(/index\.html$/,"");
 const home=t("/","/es/inicio/"), resources=t("/intuition/","/es/"), partner=t("/partnerships/","/es/colaboraciones/"), support=t("/support.html","/es/support.html"), privacy=t("/privacy.html","/es/privacy.html");
 const studio=t("/creative-studio/","/es/estudio-creativo/");
 const altLang=t("es","en");
 const altTag=[...html.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).find(x=>x.includes('hreflang="'+altLang+'"'));
 const altHref=altTag?.match(/href="https:\/\/magisym\.com([^"]*)"/)?.[1];
 const alternate=altHref||t("/es/inicio/","/");
 const active=(url===home||["/social-skills-for-kids-academy/","/es/academia-habilidades-sociales/"].includes(url))?"home":url==="/intuition-games/"?"app":(url===studio||url.startsWith("/arcade/"))?"studio":url===partner?"partner":url===support?"support":url===privacy?"privacy":url==="/terms.html"?"terms":(url.startsWith("/intuition/")||url.endsWith("-test/")||url.startsWith("/es/"))?"resources":"";
 const link=(href,label,key)=>'<a href="'+href+'"'+(active===key?' aria-current="'+(url===href?'page':'location')+'"':'')+'>'+label+'</a>';
 const primary=[link(home,t("Home","Inicio"),"home"),link("/intuition-games/","Intuition Games"+t(""," (EN)"),"app"),link(resources,t("Practice &amp; resources","Práctica y recursos"),"resources"),link(studio,t("Creative Studio","Estudio creativo"),"studio"),link(partner,t("Partnerships","Colaboraciones"),"partner"),link(support,t("Support","Soporte"),"support")].join("");
 const utility=link(privacy,t("Privacy","Privacidad"),"privacy")+link("/terms.html",t("Terms","Términos (EN)"),"terms")+'<a href="'+alternate+'" lang="'+altLang+'" hreflang="'+altLang+'"'+(!altHref?' title="'+t("Spanish homepage","English homepage")+'"':'')+'>'+t("Español","English")+'</a>';
 const htag=game?"div":"header",ftag=game?"div":"footer";
 const header='<'+htag+' class="ms-header"'+(game?' role="banner"':'')+'><div class="ms-inner"><a class="ms-brand" href="'+home+'">Magi<span>Sym</span></a><nav class="ms-utility" aria-label="'+t("Legal and language","Información legal e idioma")+'">'+utility+'</nav><nav class="ms-nav" aria-label="'+t("Main navigation","Navegación principal")+'">'+primary+'</nav></div></'+htag+'>';
 const footer='<'+ftag+' class="ms-footer"'+(game?' role="contentinfo"':'')+'><div class="ms-inner"><nav class="ms-links" aria-label="'+t("Footer navigation","Navegación del pie de página")+'">'+link(home,t("Home","Inicio"),"home")+link(studio,t("Creative Studio","Estudio creativo"),"studio")+link(partner,t("Partnerships","Colaboraciones"),"partner")+link(support,t("Support","Soporte"),"support")+link(privacy,t("Privacy","Privacidad"),"privacy")+link("/terms.html",t("Terms","Términos (EN)"),"terms")+'<a href="mailto:support@magisym.com">support@magisym.com</a><a href="https://www.instagram.com/intuition_games_app/">Instagram</a></nav><p class="ms-copy">© 2026 MagiSym Software LLC · '+t("New Hampshire, USA","New Hampshire, EE. UU.")+'</p></div></'+ftag+'>';
 if(!html.includes('href="/site-chrome.css"'))html=html.replace(/<\/head>/i,'<link rel="stylesheet" href="/site-chrome.css">\n</head>');
 if(game){
  if(html.includes('class="ms-header"'))html=html.replace(/<div class="ms-header"[\s\S]*?<\/nav><\/div><\/div>/,header);
  else html=html.replace(/<body\b[^>]*>/i,m=>m+'\n'+header);
  if(html.includes('class="ms-footer"'))html=html.replace(/<div class="ms-footer"[\s\S]*?<\/p><\/div><\/div>/,footer);
  else html=html.replace(/<\/body>/i,footer+'\n</body>');
 }else{
  if(!/<header\b[^>]*>[\s\S]*?<\/header>/i.test(html)||!/<footer\b[^>]*>[\s\S]*?<\/footer>/i.test(html))throw Error("Missing site chrome: "+path);
  html=html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/i,header).replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/i,footer);
 }
 if(url===home){html=html.replace(/href="#partnerships"/g,'href="'+partner+'"');const label=t("Explore partnership opportunities","Explora las oportunidades de colaboración");if(!html.includes('>'+label+' →</a>'))html=html.replace(/(<section class="section" id="partnerships"[\s\S]*?)(<\/section>)/,'$1<p><a href="'+partner+'">'+label+' →</a></p>$2');}
 return html;
}
export {applyChrome};
if (typeof process !== "undefined" && process.argv[1]?.endsWith("site-chrome.mjs")) {
 const fs=await import("node:fs/promises");
 const sitemap=await fs.readFile("sitemap.xml","utf8");
 for(const m of sitemap.matchAll(/<loc>https:\/\/magisym\.com\/(.*?)<\/loc>/g)){
  const path=m[1].endsWith("/")||!m[1]?m[1]+"index.html":m[1];
  const html=await fs.readFile(path,"utf8");
  const next=applyChrome(html,path);
  if(next!==html)await fs.writeFile(path,next);
 }
}

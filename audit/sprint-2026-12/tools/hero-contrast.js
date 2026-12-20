// Worst-case WCAG contrast of every text node and graphic in the hero copy column,
// against the brightest/darkest real rendered pixel behind it (copy hidden, same frame).
// usage: node wcag.js <port> <outjson>
const pw=require('playwright');const {PNG}=require('pngjs');const fs=require('fs');
const port=process.argv[2]||8123,outf=process.argv[3],cssf=process.argv[4];const injCss=cssf?fs.readFileSync(cssf,'utf8'):null;const only=process.env.W?process.env.W.split(',').map(Number):null;
function lin(c){c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4)}
function L(r,g,b){return 0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b)}
const sizes=[[320,568],[375,667],[390,844],[768,1024],[1024,768],[1280,800],[1363,936],[1440,900],[1920,1080]];
(async()=>{const b=await pw.chromium.launch();const res=[];
for(const [W,H] of sizes){if(only&&!only.includes(W))continue;const mob=W<768;
 const c=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:1,isMobile:mob,hasTouch:mob});
 await c.addInitScript((rc)=>{localStorage.setItem('echo11_consent','denied');if(rc)localStorage.setItem('echo11_recent',JSON.stringify({k:'40hz',t:Date.now()}));},!!process.env.RECENT);
 await c.route(/i\.ytimg\.com|googletagmanager|_vercel/,r=>r.abort());
 for(const lang of ['en','he']){const p=await c.newPage();await p.goto(`http://127.0.0.1:${port}`+(lang==='en'?'/':'/he/'),{waitUntil:'load'});if(injCss)await p.addStyleTag({content:injCss});await p.waitForTimeout(3600);
  const items=await p.evaluate(()=>{const root=document.querySelector('.hero .wrap');const out=[];const vis=r=>r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;
   const cat=el=>{if(el.closest('h1'))return'h1';if(el.closest('.hdek'))return'subtitle';if(el.closest('.recent'))return'recently played';if(el.closest('.phead'))return'label';if(el.closest('.kw'))return'intro';if(el.closest('.gl'))return'group';if(el.closest('.sp'))return'duration/wave';if(el.closest('.prow'))return'session name';if(el.closest('.status'))return'status/link';return'other';};
   const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
   while((n=w.nextNode())){if(!n.textContent.trim())continue;const el=n.parentElement;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||el.closest('[hidden]'))continue;
    const rg=document.createRange();rg.selectNodeContents(n);const rects=[...rg.getClientRects()].filter(vis).map(r=>[r.left,r.top,r.width,r.height]);if(!rects.length)continue;
    const fs=parseFloat(cs.fontSize),fw=parseInt(cs.fontWeight);const large=fs>=24||(fs>=18.66&&fw>=700);
    out.push({kind:'text',cat:cat(el),txt:n.textContent.trim().slice(0,24),color:cs.color,op:+cs.opacity,need:large?3:4.5,rects});}
   root.querySelectorAll('.prow .go svg, .prow .ilisten-btn').forEach(el=>{const r=el.getBoundingClientRect();if(!vis(r))return;const cs=getComputedStyle(el);
    const isBtn=el.matches('.ilisten-btn');out.push({kind:'graphic',cat:isBtn?'play button ring':'arrow',txt:'',color:isBtn?cs.borderTopColor:cs.color,op:1,need:3,rects:[[r.left,r.top,r.width,r.height]],ring:isBtn});});
   // effective opacity from ancestors
   return out;});
  await p.evaluate(()=>{const st=document.createElement('style');st.textContent='.hero .hcol>*{visibility:hidden!important}';document.head.appendChild(st);const cb=document.getElementById('cookieConsent');if(cb)cb.style.display='none';});
  await p.waitForTimeout(150);
  const png=PNG.sync.read(await p.screenshot());
  for(const it of items){const m=it.color.match(/[\d.]+/g).map(Number);const a=(m[3]===undefined?1:m[3]);let worst=99;
   for(const [x,y,w,h] of it.rects){for(let yy=Math.max(0,Math.floor(y));yy<Math.min(png.height,Math.ceil(y+h));yy++)for(let xx=Math.max(0,Math.floor(x));xx<Math.min(png.width,Math.ceil(x+w));xx++){
     if(it.ring){const inner=Math.min(xx-x,x+w-xx,yy-y,y+h-yy);if(inner>3)continue;}
     const i=(yy*png.width+xx)*4;const br=png.data[i],bg=png.data[i+1],bb=png.data[i+2];
     const fr=m[0]*a+br*(1-a),fg=m[1]*a+bg*(1-a),fb=m[2]*a+bb*(1-a);const l1=L(fr,fg,fb),l2=L(br,bg,bb);const cr=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);if(cr<worst)worst=cr;}}
   res.push({W,H,lang,cat:it.cat,kind:it.kind,txt:it.txt,need:it.need,worst:+worst.toFixed(2)});}
  await p.close();}
 await c.close();}
fs.writeFileSync(outf,JSON.stringify(res));
// summary: worst per category per width/lang
const key=r=>`${r.W}|${r.lang}|${r.cat}`;const agg={};for(const r of res){const k=key(r);if(!agg[k]||r.worst<agg[k].worst)agg[k]=r;}
const fails=Object.values(agg).filter(r=>r.worst<r.need);
console.log('categories measured',Object.keys(agg).length,'failing',fails.length);
for(const r of fails) console.log(`FAIL ${r.W} ${r.lang} ${r.cat} "${r.txt}" worst ${r.worst} < ${r.need}`);
await b.close();})();

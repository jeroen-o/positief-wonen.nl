const { chromium } = require('playwright');
const B='http://localhost:8765/positief-wonen.nl/';
const PAGES=['','contact/','diensten/energielabel/','diensten/energielabel/bestellen/','oplossingen/verwarmen/warmtepomp/','informatie/over-ons/','toegankelijkheid/','financieelzeker/'];
(async()=>{const b=await chromium.launch();
 // 1. Toetsenbord
 const kb=await b.newPage({viewport:{width:1280,height:900}});
 for(const p of PAGES.slice(0,7)){
  await kb.goto(B+p,{waitUntil:'load'});await kb.waitForTimeout(800);
  await kb.evaluate(()=>document.querySelectorAll('.avia-cookie-consent').forEach(e=>e.remove()));
  await kb.keyboard.press('Tab');
  const first=await kb.evaluate(()=>({cls:document.activeElement.className,txt:document.activeElement.textContent.trim().slice(0,30)}));
  await kb.keyboard.press('Enter');await kb.waitForTimeout(200);
  const afterSkip=await kb.evaluate(()=>document.activeElement.id||document.activeElement.tagName);
  let invisible=0,noOutline=0,seen=new Set(),stuck=0,last=null,n=0;
  for(let i=0;i<80;i++){await kb.keyboard.press('Tab');n++;
   const r=await kb.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const rc=e.getBoundingClientRect();const cs=getComputedStyle(e);
    const vis=rc.width>0&&rc.height>0&&cs.visibility!=='hidden'&&cs.opacity!=='0';
    const ring=(cs.outlineStyle!=='none'&&parseFloat(cs.outlineWidth)>=2)||/rgb/.test(cs.boxShadow);
    return {id:e.tagName+'|'+(e.id||'')+'|'+(e.getAttribute('href')||'')+'|'+e.textContent.trim().slice(0,20),vis,ring}});
   if(!r)continue; if(r.id===last)stuck++; last=r.id; if(!r.vis)invisible++; else if(!r.ring)noOutline++; seen.add(r.id);}
  console.log((p||'home').padEnd(36),'1e Tab:',first.cls.includes('pw-skip-link')?'skiplink ✓':'✗ '+first.txt,'| skip→',afterSkip,'| uniek gefocust:',seen.size,'| onzichtbaar:',invisible,'| zonder focusrand:',noOutline,'| vast:',stuck>5?'JA':'nee');
 }
 // 2. Reflow 320px
 const rf=await b.newPage({viewport:{width:320,height:256}});
 for(const p of PAGES){await rf.goto(B+p,{waitUntil:'load'});await rf.waitForTimeout(700);
  const r=await rf.evaluate(()=>{const W=document.documentElement.clientWidth;const over=[...document.querySelectorAll('#main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>W+1&&getComputedStyle(e).position!=='fixed'&&!e.closest('.avia-slideshow,.avia-content-slider-inner,.slide-entry-wrap,.pw-hp,.screen-reader-text,table,pre,.av-burger-overlay')}).slice(0,3).map(e=>e.tagName+'.'+String(e.className).slice(0,40)+'@'+Math.round(e.getBoundingClientRect().right));return {sw:document.documentElement.scrollWidth,W,over}});
  console.log('reflow 320px',(p||'home').padEnd(34), r.sw>r.W+1?('H-SCROLL '+r.sw+' '+r.over.join(' ; ')):'ok');}
 // 3. Tekstafstand
 const ts=await b.newPage({viewport:{width:1280,height:900}});
 for(const p of PAGES.slice(0,5)){await ts.goto(B+p,{waitUntil:'load'});await ts.waitForTimeout(600);
  await ts.addStyleTag({content:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'});await ts.waitForTimeout(300);
  const clipped=await ts.evaluate(()=>[...document.querySelectorAll('#main p,#main h1,#main h2,#main h3,#main li,#main a,#main label,#main button')].filter(e=>{let n=e.parentElement;for(let k=0;k<3&&n;k++,n=n.parentElement){const cs=getComputedStyle(n);if((cs.overflow==='hidden'||cs.overflowY==='hidden')&&n.scrollHeight>n.clientHeight+4&&n.clientHeight>0&&e.offsetParent)return true}return false}).slice(0,3).map(e=>e.tagName+':'+e.textContent.trim().slice(0,30)));
  console.log('tekstafstand',(p||'home').padEnd(34),clipped.length?'AFGEKAPT: '+clipped.join(' | '):'ok');}
 await b.close()})();

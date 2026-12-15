const { chromium, devices } = require('playwright');
const B='http://localhost:8765/positief-wonen.nl/';const D='/tmp/claude-0/s/005707611078/scratchpad/ux/';
(async()=>{const b=await chromium.launch();
for(const [naam,opt] of [['desktop',{viewport:{width:1280,height:800}}],['iphone',devices['iPhone 13']]]){const c=await b.newContext(opt);
 for(const u of ['','contact/','diensten/energielabel/bestellen/']){const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(B+u,{waitUntil:'load'});await p.waitForTimeout(900);
  const top0=await p.evaluate(()=>document.querySelector('#main').getBoundingClientRect().top);
  const before=await p.evaluate(()=>{const h=document.getElementById('header');return {pos:getComputedStyle(h).position,h:h.offsetHeight}});
  await p.mouse.wheel(0,1500);await p.waitForTimeout(500);
  const r=await p.evaluate(()=>{const h=document.getElementById('header');const rc=h.getBoundingClientRect();const bg=getComputedStyle(h.querySelector('.header_bg')).backgroundColor;return {top:Math.round(rc.top),h:Math.round(rc.height),bg,transp:h.classList.contains('av_header_transparency')}});
  if(u==='')await p.screenshot({path:D+'sticky-'+naam+'.png'});
  // focus niet verstopt: tab naar een link midden op de pagina
  await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(200);
  let obscured=0;for(let i=0;i<40;i++){await p.keyboard.press('Tab');const o=await p.evaluate(()=>{const e=document.activeElement;if(!e||e.closest('#header'))return 0;if(e.classList.contains('pw-skip-link'))return 0;const r=e.getBoundingClientRect();const hb=document.getElementById('header').getBoundingClientRect().bottom;return r.height>0&&r.bottom<=hb&&r.top>=0?1:0});obscured+=o}
  // skiplink
  await p.evaluate(()=>window.scrollTo(0,0));await p.keyboard.press('Home');
  console.log(naam.padEnd(7),(u||'home').padEnd(32),'start:',before.pos,before.h+'px | main-top',Math.round(top0),'| na scroll: top',r.top,'h',r.h,'bg',r.bg,'transp',r.transp,'| focus verstopt:',obscured,'| JS-fouten:',errs.length);
  await p.close()}
 // menu mobiel na scroll
 if(naam==='iphone'){const p=await c.newPage();await p.goto(B,{waitUntil:'load'});await p.waitForTimeout(800);await p.mouse.wheel(0,1200);await p.touchscreen.tap(1,1).catch(()=>{});await p.waitForTimeout(300);
  await p.locator('.av-burger-menu-main > a').tap();await p.waitForTimeout(900);
  console.log('mobiel menu na scrollen open:',await p.evaluate(()=>[...document.querySelectorAll('.av-burger-overlay a')].filter(a=>a.offsetParent).length),'links');await p.screenshot({path:D+'sticky-menu.png'});}
 await c.close()}
await b.close()})();

const { chromium, devices } = require('playwright'); const fs=require('fs');
const axeSrc=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
const B='http://localhost:8765/positief-wonen.nl/';
const PAGES=['','contact/','diensten/','diensten/energielabel/','diensten/energielabel/bestellen/','diensten/advies/afspraak-maken/','oplossingen/','oplossingen/verwarmen/warmtepomp/','informatie/over-ons/','verbetercheck/','financieelzeker/'];
(async()=>{const b=await chromium.launch();
for(const dev of ['iPhone 13','Pixel 7']){
 const ctx=await b.newContext({...devices[dev]}); const pg=await ctx.newPage();
 const errs=[];pg.on('pageerror',e=>errs.push(e.message.slice(0,100)));
 const bad=new Set();pg.on('response',r=>{if(r.url().startsWith('http://localhost')&&r.status()>=400&&r.request().method()==='GET')bad.add(r.status()+' '+r.url().replace(B,''))});
 await pg.route(/formsubmit\.co/, r=>r.fulfill({status:200,contentType:'application/json',body:'{"success":"true"}'}));
 console.log('\n=== '+dev+' ('+devices[dev].viewport.width+'px) ===');
 for(const p of PAGES){
  await pg.goto(B+p,{waitUntil:'load'});await pg.waitForTimeout(1200);
  const r=await pg.evaluate(()=>{const W=document.documentElement.clientWidth;
   const over=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.right>W+2&&cs.position!=='fixed'&&!e.closest('.av-burger-overlay,.avia-slideshow,.av-burger-overlay-scroll,.pw-hp,.avia-slideshow-inner,.screen-reader-text')&&cs.visibility!=='hidden'}).slice(0,3).map(e=>e.tagName+'.'+String(e.className).slice(0,30)+' r='+Math.round(e.getBoundingClientRect().right));
   const small=[...document.querySelectorAll('#main a, #main button, #main input:not([type=hidden]), #main select, #header a')].filter(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&(r.width<24||r.height<24)&&cs.display!=='inline'&&!e.closest('p,li')&&e.offsetParent}).length;
   const fs=[...document.querySelectorAll('#main input:not([type=hidden]):not([type=checkbox]):not([type=radio]),#main select,#main textarea')].filter(e=>e.offsetParent&&parseFloat(getComputedStyle(e).fontSize)<16).length;
   return {scrollX:document.documentElement.scrollWidth>W+2, sw:document.documentElement.scrollWidth, W, over, small, inputsUnder16px:fs};});
  await pg.addScriptTag({content:axeSrc});
  const ax=await pg.evaluate(async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']})).violations.map(v=>v.id+'('+v.nodes.length+')'));
  console.log((p||'home').padEnd(34), r.scrollX?('HORIZONTAAL SCROLLEN '+r.sw+'>'+r.W+' '+r.over.join(' | ')):'geen h-scroll', '| kleine doelen:',r.small,'| invoer<16px:',r.inputsUnder16px,'| axe:',ax.join(' ')||'0');
 }
 // menu
 await pg.goto(B,{waitUntil:'load'});await pg.waitForTimeout(800);
 const burger=pg.locator('.av-burger-menu-main > a').first();
 const before=await burger.getAttribute('aria-expanded');
 await burger.click();await pg.waitForTimeout(900);
 const menu=await pg.evaluate(()=>({open:document.documentElement.classList.contains('av-burger-overlay-active'),links:[...document.querySelectorAll('.av-burger-overlay a')].filter(a=>a.offsetParent).length,exp:document.querySelector('.av-burger-menu-main > a').getAttribute('aria-expanded')}));
 await pg.screenshot({path:'/home/user/mobiel-menu-'+dev.replace(/\s/g,'')+'.png'});
 await pg.keyboard.press('Escape');await pg.waitForTimeout(700);
 const closed=await pg.evaluate(()=>!document.documentElement.classList.contains('av-burger-overlay-active'));
 console.log('Menu: aria-expanded vóór',before,'| open',menu.open,'links',menu.links,'aria-expanded',menu.exp,'| Escape sluit:',closed);
 // formulier
 await pg.goto(B+'contact/',{waitUntil:'load'});await pg.waitForTimeout(600);
 await pg.fill('#input_6_1','Test');await pg.fill('#input_6_2','t@voorbeeld.nl');await pg.fill('#input_6_3','Vraag');await pg.locator('#choice_6_4_1').tap();
 await pg.locator('#gform_6 .gform_button').tap();await pg.waitForTimeout(600);
 console.log('Contactformulier (tap):', await pg.locator('.pw-confirmation').count()?'verstuurd + bevestiging':'MISLUKT');
 await pg.goto(B,{waitUntil:'load'});await pg.waitForTimeout(1500);
 await pg.screenshot({path:'/home/user/mobiel-home-'+dev.replace(/\s/g,'')+'.png'});
 console.log('JS-fouten:',errs.length?[...new Set(errs)].join(' / '):'geen','| 404:',bad.size?[...bad].slice(0,5).join(' / '):'geen');
 await ctx.close();}
await b.close()})();

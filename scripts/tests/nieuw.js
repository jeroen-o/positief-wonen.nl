const { chromium, devices } = require('playwright');const fs=require('fs');
const axeSrc=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
const B=process.argv[2]||'http://localhost:8765/positief-wonen.nl/';const D='/tmp/claude-0/s/005707611078/scratchpad/ux/n-';
(async()=>{const b=await chromium.launch();
for(const [n,o] of [['desktop',{viewport:{width:1280,height:900}}],['mobiel',devices['iPhone 13']]]){
 const c=await b.newContext(o);const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(B);await p.waitForTimeout(1500);await p.evaluate(()=>document.querySelectorAll('.avia-cookie-consent').forEach(e=>e.remove()));
 const tp=await p.$$eval('.pw-tp',a=>a.map(x=>({label:x.getAttribute('aria-label'),zichtbaar:x.getBoundingClientRect().width>0,href:x.href})));console.log(n,'trustpilot:',JSON.stringify(tp));
 const h=p.locator('.pw-tp').first();if(await h.isVisible())await h.screenshot({path:D+n+'-tp-header.png'});
 const r=p.locator('.pw-reviews');await r.scrollIntoViewIfNeeded();await r.screenshot({path:D+n+'-reviews.png'}).catch(e=>console.log('reviews',e.message.slice(0,80)));
 await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(700);await p.screenshot({path:D+n+'-footer.png'});
 console.log(n,'footer links:',(await p.$$eval('footer a',a=>a.map(x=>x.textContent.trim()).filter(Boolean))).join(' | '));
 await p.addScriptTag({content:axeSrc});console.log(n,'axe home:',JSON.stringify(await p.evaluate(async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']})).violations.map(v=>v.id+':'+v.nodes[0].target))));
 await p.goto(B+'voor-adviseurs/');await p.addScriptTag({content:axeSrc});console.log(n,'axe adviseurs:',JSON.stringify(await p.evaluate(async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']})).violations.map(v=>v.id))));
 await p.screenshot({path:D+n+'-adviseurs.png',fullPage:true});
 await p.route('https://formsubmit.co/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"success":"true"}'}));
 await p.click('#verstuur');console.log(n,'lege verzending focus:',await p.evaluate(()=>document.activeElement.id));
 await p.fill('#naam','Test');await p.fill('#kantoor','Test BV');await p.fill('#email','test@voorbeeld.nl');await p.check('#akkoord',{force:true});await p.click('#verstuur');await p.waitForTimeout(600);
 console.log(n,'adviseurs verstuurd:',(await p.textContent('#verstuurd')).trim());
 await p.goto(B+'verduurzamingscheck/');await p.waitForTimeout(800);console.log(n,'oude url ->',p.url(),await p.title());
 console.log(n,'fouten:',errs);await c.close()}
await b.close()})();

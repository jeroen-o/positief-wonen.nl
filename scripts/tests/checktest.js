const { chromium, devices } = require('playwright');
const fs=require('fs');const axeSrc=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
const B=(process.argv[2]||'http://localhost:8765/positief-wonen.nl/')+'verduurzamingscheck/';
const D='/tmp/claude-0/s/005707611078/scratchpad/ux/';
async function axe(p,label){await p.addScriptTag({content:axeSrc});const v=await p.evaluate(async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']})).violations.map(v=>v.id+':'+v.nodes.length+' '+v.nodes[0].target.join(' ')));console.log(label,'axe',v.length?v:'0');}
(async()=>{const b=await chromium.launch();
for(const [naam,opt] of [['desktop',{viewport:{width:1280,height:900}}],['mobiel',devices['iPhone 13']]]){
 const c=await b.newContext(opt);const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 let sent=null;await p.route('https://formsubmit.co/**',r=>{sent=JSON.parse(r.request().postData());r.fulfill({status:200,contentType:'application/json',body:'{"success":"true"}'})});
 await p.goto(B);await axe(p,naam+' stap1-leeg');
 // validatie
 await p.click('button[data-naar="2"]');console.log('validatie focus:',await p.evaluate(()=>document.activeElement.id),await p.textContent('#postcode-fout'));
 await p.fill('#postcode','5242 JB');await p.fill('#huisnummer','13');await p.locator('#huisnummer').blur();
 await p.waitForSelector('.pw-woning-gegevens',{timeout:20000}).catch(()=>console.log('geen BAG-kaart:',p.textContent('#woningkaart')));
 console.log('BAG bouwjaar/opp:',await p.inputValue('#bouwjaar'),await p.inputValue('#opp'));
 await p.check('input[name=type][value=tussen]',{force:true});
 await axe(p,naam+' stap1-ingevuld');await p.screenshot({path:D+'check-'+naam+'-1.png',fullPage:true});
 await p.click('button[data-naar="2"]');console.log('stap2 zichtbaar',await p.isVisible('#stap-2'),'focus',await p.evaluate(()=>document.activeElement.id));
 await axe(p,naam+' stap2');
 await p.fill('#gas','1400');
 await p.click('button[data-naar="3"]');
 console.log('tegels:',(await p.$$eval('.tegel',t=>t.map(x=>x.textContent))).join(' | '));
 console.log('stappen:',(await p.$$eval('.stappen h4',t=>t.map(x=>x.textContent))).join(' | '));
 await axe(p,naam+' stap3');await p.screenshot({path:D+'check-'+naam+'-3.png',fullPage:true});
 await p.click('button[data-naar="4"]');
 await p.click('#verstuur');console.log('fout bij leeg:',await p.evaluate(()=>document.activeElement.id));
 await p.fill('#naam','Test Persoon');await p.fill('#email','test@voorbeeld.nl');await p.check('#akkoord',{force:true});
 await axe(p,naam+' stap4');
 await p.click('#verstuur');await p.waitForTimeout(800);
 console.log('verstuurd:',await p.textContent('#verstuurd'),'mail-velden:',sent&&Object.keys(sent).length,sent&&sent.Stappenplan.split('\n')[0]);
 console.log('opslag:',await p.evaluate(()=>sessionStorage.getItem('pw-gegevens')));
 await p.goto(B.replace('verduurzamingscheck/','contact/'));await p.waitForTimeout(1500);
 console.log('contact voorinvul naam/email:',await p.evaluate(()=>[...document.querySelectorAll('input')].filter(i=>i.value&&i.type!=='hidden'&&i.type!=='radio'&&i.type!=='checkbox').map(i=>i.value).join(',')));
 console.log(naam,'fouten:',errs.filter(e=>!/wpsl|501|favicon/.test(e)));await c.close()}
await b.close()})();

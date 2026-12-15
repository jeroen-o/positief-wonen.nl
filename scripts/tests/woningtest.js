const { chromium, devices } = require('playwright');
const B=process.argv[2]||'http://localhost:8765/positief-wonen.nl/';const D='/tmp/claude-0/s/005707611078/scratchpad/ux/';
(async()=>{const b=await chromium.launch();
for(const [naam,opt] of [['desktop',{viewport:{width:1280,height:900}}],['mobiel',devices['iPhone 13']]]){
 const c=await b.newContext(opt);const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.route(/formsubmit\.co/, r=>r.fulfill({status:200,contentType:'application/json',body:'{"success":"true"}'}));
 // 1. afspraak maken: gegevens invullen
 await p.goto(B+'diensten/advies/afspraak-maken/',{waitUntil:'load'});await p.waitForTimeout(800);
 const ac=await p.evaluate(()=>[...document.querySelectorAll('form[id^=gform_] [autocomplete]')].map(e=>e.getAttribute('autocomplete')).filter(a=>a!=='off').join(','));
 await p.evaluate(()=>{const lab=t=>[...document.querySelectorAll('form[id^=gform_] label')].find(l=>l.textContent.replace(/\*/g,'').trim().toLowerCase()===t);
  const set=(t,v)=>{const l=lab(t);if(!l)return;const i=document.getElementById(l.htmlFor);if(!i)return;i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))};
  set('voornaam','Jan');set('achternaam','Jansen');set('e-mail','jan@voorbeeld.nl');set('telefoon','0612345678');set('postcode','5211AA');set('huisnummer','1B');});
 await p.waitForTimeout(4000);
 const kaart1=await p.evaluate(()=>{const k=document.querySelector('.pw-woning');return k&&!k.hidden?k.innerText.replace(/\n+/g,' | ').slice(0,300):'geen'});
 const vel=await p.evaluate(()=>[...document.querySelectorAll('form[id^=gform_] input')].filter(i=>i.value&&/straat|plaats|woonopp/i.test((document.querySelector('label[for="'+i.id+'"]')||{}).textContent||'')).map(i=>(document.querySelector('label[for="'+i.id+'"]').textContent.trim())+'='+i.value).join('; '));
 await p.waitForTimeout(2500);const img=await p.evaluate(()=>{const i=document.querySelector('.pw-woning img');return i?(i.naturalWidth)+'px':'-'});
 await p.locator('.pw-woning >> nth=0').scrollIntoViewIfNeeded().catch(()=>{});await p.waitForTimeout(1500);
 await p.locator('.pw-woning >> nth=0').screenshot({path:D+'woning-'+naam+'.png'}).catch(e=>console.log('shot',e.message));
 console.log(naam,'| autocomplete:',ac,'\n  kaart:',kaart1,'\n  ingevuld uit BAG:',vel||'-','| luchtfoto geladen:',img);
 // 2. contact: voorgevuld?
 await p.goto(B+'contact/',{waitUntil:'load'});await p.waitForTimeout(900);
 console.log('  contact:',await p.evaluate(()=>[...document.querySelectorAll('#gform_6 input')].filter(i=>i.value&&i.type!=='hidden'&&i.type!=='checkbox').map(i=>i.name+'='+i.value).join(', ')),'| melding:',await p.locator('.pw-voorinvul').count());
 // 3. energielabel: postcode/huisnummer/soort voorgevuld + kaart in stap 2
 await p.goto(B+'diensten/energielabel/bestellen/',{waitUntil:'load'});await p.waitForTimeout(4000);
 console.log('  energielabel stap1:',await p.evaluate(()=>[...document.querySelectorAll('#gform_page_1_1 input[type=text]')].filter(i=>i.value).map(i=>i.value).join(', ')),'| oppervlak (stap 2):',await p.inputValue('#input_1_38'),'| totaalprijs:',await p.inputValue('#input_1_26'));
 // 4. wissen
 await p.goto(B+'contact/',{waitUntil:'load'});await p.waitForTimeout(800);await p.locator('.pw-voorinvul button').click();
 console.log('  na wissen: naam="'+await p.inputValue('#input_6_1')+'" opslag=',await p.evaluate(()=>sessionStorage.getItem('pw-gegevens')),'| JS-fouten:',errs.length?errs.join(' / '):'geen');
 await c.close()}
await b.close()})();

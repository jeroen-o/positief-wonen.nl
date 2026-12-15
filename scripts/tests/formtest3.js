const { chromium } = require('playwright');
const B='http://localhost:8765/positief-wonen.nl/';
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1280,height:900}});
let sent=null; await pg.route(/formsubmit\.co/, r=>{try{sent=JSON.parse(r.request().postData())}catch(e){sent={_subject:'(multipart)'}};r.fulfill({status:200,contentType:'application/json',body:'{"success":"true"}'})});
const P=process.argv[2]; await pg.goto(B+P,{waitUntil:'load'});await pg.waitForTimeout(800);
const f='form[id^=gform_]';
0&&console.log('voorinvullen:', await pg.evaluate(()=>[...document.querySelectorAll('input[type=radio]:checked')].map(r=>r.value).join(' | ')));
// stap 1 invullen: alle zichtbare verplichte velden
async function fillVisible(){ await pg.evaluate(()=>{
  const vis=e=>{let n=e;while(n&&n!==document.body){const c=getComputedStyle(n);if(c.display==='none'||c.visibility==='hidden')return false;n=n.parentElement}return true};
  document.querySelectorAll('form[id^=gform_] .gfield_contains_required').forEach(w=>{ if(!vis(w))return;
    const r=w.querySelector('input[type=radio],input[type=checkbox]'); if(r){ if(!w.querySelector('input:checked')){ const l=document.querySelector('label[for="'+r.id+'"]'); (vis(r)||!l)?r.click():l.click(); } return;}
    w.querySelectorAll('input:not([type=hidden]):not([type=file]),textarea,select').forEach(i=>{ if(!vis(i)||i.value)return;
      if(i.tagName==='SELECT'){i.selectedIndex=1;i.dispatchEvent(new Event('change',{bubbles:true}))} else if(i.type==='email') i.value='test@voorbeeld.nl'; else if(/postcode/i.test((document.querySelector('label[for="'+i.id+'"]')||{}).textContent||'')) i.value='1234AB'; else if(i.type==='number'||i.dataset.mask) i.value='12'; else if(i.type==='tel') i.value='0612345678'; else if(/postcode/i.test((document.querySelector('label[for="'+i.id+'"]')||w).textContent)) i.value='1234 AB'; else i.value='Test';
      i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));});});}); }
for(const fi of await pg.locator('input[type=file]').all()){ if(await fi.isVisible().catch(()=>false)) await fi.setInputFiles({name:'cv.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 test')}); }
let nativePost=null; pg.on('request',r=>{if(r.method()==='POST'&&/formsubmit\.co\/info/.test(r.url())) nativePost=r.url()+' multipart='+/multipart/.test(r.headers()['content-type']||'')+' bijlage='+/cv\.pdf/.test(r.postData()||'')});
for(let step=1;step<=4;step++){
  await fillVisible();
  const next=pg.locator(f+' .gform_next_button:visible');
  if(await next.count()){ await next.first().click(); await pg.waitForTimeout(300);
    const err=await pg.locator('.pw-error-summary').innerText().catch(()=>null);
    console.log('stap',step,'-> volgende', err?('FOUT: '+err.replace(/\n+/g,' / ')):'ok', '| stap-tekst:', await pg.evaluate(()=>document.activeElement.className.slice(0,40)));
    if(err) break;
  } else { 0&&console.log('submit-knop:', await pg.locator(f+' .gform_button:visible').first().evaluate(e=>e.outerHTML.slice(0,200))); pg.on('pageerror',e=>console.log('ERR',e.message));  await pg.locator(f+' .gform_button:visible').first().click(); await pg.waitForTimeout(500); await pg.waitForTimeout(500); if(nativePost) console.log(P,'=> NATIVE POST', nativePost); console.log(P,'=> velden:', sent?Object.keys(sent).filter(k=>k[0]!=='_').length:'GEEN', sent?('subject: '+sent._subject):'', '| fout:', await pg.locator('.pw-error-summary').innerText().catch(()=>'-'), '| bevestiging:', await pg.locator('.pw-confirmation').count()); break; }
}

await b.close()})();

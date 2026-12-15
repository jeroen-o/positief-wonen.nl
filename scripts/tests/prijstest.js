const { chromium } = require('playwright');
const B='http://localhost:8765/positief-wonen.nl/diensten/energielabel/bestellen/';
const cases=[['Tussenwoning',120,'295','Nee','Nee',360],['Appartement',40,'295','Nee','Nee',295],['Vrijstaand',450,'295','Nee','Nee',560],['Hoekwoning',90,'199','Ja','Ja',335+199+150+25],['Twee onder een kap',210,'125','Nee','Ja',410+125+25]];
(async()=>{const b=await chromium.launch();const errs=[];
for(const [soort,m2,dienst,spoed,sleutel,verwacht] of cases){const p=await b.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(B,{waitUntil:'load'});await p.waitForTimeout(800);
 await p.evaluate(([soort,dienst,spoed,sleutel])=>{const pick=(n,pre)=>{const r=[...document.querySelectorAll('#gform_1 input[name="'+n+'"]')].find(x=>x.value.startsWith(pre)||x.value.endsWith('|'+pre));if(r){r.checked=true;jQuery(r).trigger('click').trigger('change')}return !!r};
  return [pick('input_27',soort+'|'),pick('input_140',dienst==='295'?'Energielabel vanaf':dienst),pick('input_33',spoed+'|'),pick('input_131',sleutel+'|'),pick('input_141','Nee')]},[soort,dienst,spoed,sleutel]);
 await p.fill('#gform_1 input[id^=input_1_][aria-required=true] >> nth=0','1234AB').catch(()=>{});
 await p.evaluate(()=>{document.querySelectorAll('#gform_page_1_1 .gfield_contains_required input[type=text]').forEach(i=>{if(!i.value){i.value=/post/i.test(i.closest('.gfield').textContent)?'1234AB':'12';i.dispatchEvent(new Event('change',{bubbles:true}))}})});
 await p.locator('#gform_1 .gform_next_button:visible').first().click();await p.waitForTimeout(500);
 const err=await p.locator('.pw-error-summary').innerText().catch(()=>'');if(err)console.log('stap1 fout',err.replace(/\n+/g,' / '));
 const ro=await p.evaluate(()=>document.getElementById('input_1_38').readOnly);
 await p.fill('#input_1_38',String(m2));await p.waitForTimeout(900);
 const tot=await p.inputValue('#input_1_26');
 const n=parseFloat(tot.replace(/[^\d,]/g,'').replace(',','.'));
 console.log(soort.padEnd(19),String(m2).padStart(3)+' m²',('dienst '+dienst).padEnd(11),'spoed',spoed,'sleutel',sleutel,'→',tot.padEnd(10),n===verwacht?'✓':'✗ verwacht € '+verwacht,ro?'(alleen-lezen!)':'');await p.close()}
console.log('JS-fouten:',errs.length?errs.join(' | '):'geen');await b.close()})();

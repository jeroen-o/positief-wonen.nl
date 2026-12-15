const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:8765/positief-wonen.nl/financieelzeker/',{waitUntil:'load'});await pg.waitForTimeout(2500);
const r=await pg.evaluate(async()=>{const $=(window.fbuilderjQuery||window.jQuery);const F=$.fbuilder.forms[Object.keys($.fbuilder.forms)[0]];
 const g=n=>F.getItem(n+'_1'); const set=(n,v)=>{const el=document.getElementById(n+'_1')||document.querySelector('[name="'+n+'_1"]');return el};
 // tussenwoning, 2 bewoners
 $('#fieldname1_1').val('1').trigger('change');
 $('[name="fieldname14_1[]"]').prop('checked',true).trigger('change');  // spouw
 $('[name="fieldname29_1[]"]').prop('checked',true).trigger('change');  // hybride wp
 $('#fieldname86_1').val('0').trigger('change');
 await new Promise(r=>setTimeout(r,1500));
 const v=n=>{const e=document.getElementById(n+'_1');return e?e.value:null};
 return {kwh:v('fieldname6'),m3:v('fieldname7'),gas:v('fieldname88'),wpM3:v('fieldname142'),spouwM3:v('fieldname136'),totaalJaar:v('fieldname145'),perMaand:v('fieldname134'),investering:v('fieldname35'),subsidie:v('fieldname98'),hoofdsom:v('fieldname96'),maandlast:v('fieldname102'),rente:v('fieldname82'),looptijd:v('fieldname84')};});
console.log(JSON.stringify(r,null,1));console.log('JS-fouten:',errs.length?errs:'geen');await b.close()})();

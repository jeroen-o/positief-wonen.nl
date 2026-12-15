// Maakt reclamebeelden per campagne en formaat. Gebruik: node maak-beelden.js <site-root> <uitvoermap>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), UIT = path.resolve(process.argv[3]);
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, 'campagnes.json'), 'utf8'));
const FONT = 'file://' + path.join(__dirname, 'montserrat.woff2');
const LOGO_W = 'file://' + path.join(ROOT, 'wp-content/uploads/2021/12/Positief-Wonen_Logo_transparant.svg');
const LOGO = 'file://' + path.join(ROOT, 'wp-content/uploads/2021/12/Positief-Wonen_Logo_def.svg');
const FORMATEN = [
  { id: 'linkedin', w: 1200, h: 627, lay: 'breed', s: 1 },
  { id: 'instagram', w: 1080, h: 1080, lay: 'hoog', s: 1.15, foto: 0.42 },
  { id: 'story', w: 1080, h: 1920, lay: 'hoog', s: 1.85, foto: 0.42 },
  { id: 'mailbanner', w: 1200, h: 400, lay: 'breed', s: 0.82, kort: true },
];
const css = (f) => `@font-face{font-family:M;src:url(${FONT});font-weight:100 900}
*{box-sizing:border-box;margin:0}body{width:${f.w}px;height:${f.h}px;overflow:hidden;font-family:M,sans-serif;background:#1f5c16;color:#fff}
.b{position:absolute;inset:0;display:flex;${f.lay === 'breed' ? '' : 'flex-direction:column-reverse'}}
.p{background:#1f5c16;display:flex;flex-direction:column;justify-content:center;gap:${22 * f.s}px;padding:${50 * f.s}px ${56 * f.s}px;${f.lay === 'breed' ? 'width:56%' : 'flex:1'};position:relative}
.p:after{content:"";position:absolute;${f.lay === 'breed' ? 'right:0;top:0;bottom:0;width:10px' : 'left:0;right:0;top:0;height:10px'};background:#f18a00}
.f{${f.lay === 'breed' ? 'flex:1' : 'height:' + Math.round(f.h * f.foto) + 'px;flex:none'};background-size:cover}
.logo{height:${(f.kort ? 64 : 88) * f.s}px;align-self:flex-start}
h1{font-weight:800;font-size:${46 * f.s}px;line-height:1.12;letter-spacing:-.01em}
p{font-weight:600;font-size:${22 * f.s}px;line-height:1.4;opacity:.95}
.r{display:flex;align-items:center;gap:${24 * f.s}px;flex-wrap:wrap}
.c{background:#f18a00;color:#fff;font-weight:800;font-size:${22 * f.s}px;padding:${14 * f.s}px ${26 * f.s}px;border-radius:999px}
.u{font-weight:600;font-size:${20 * f.s}px;opacity:.9}`;
const html = (c, f) => `<!doctype html><meta charset=utf-8><style>${css(f)}</style><div class=b>
<div class=p><img class=logo src="${LOGO_W}" alt=""><h1>${c.kop}</h1>${f.kort ? '' : '<p>' + c.sub + '</p>'}
<div class=r><span class=c>${c.cta} →</span><span class=u>positiefwonen.nl</span></div></div>
<div class=f style="background-image:url('file://${path.join(ROOT, c.foto)}');background-position:${c.pos}"></div></div>`;
(async () => {
  fs.mkdirSync(UIT, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  const tmp = path.join(UIT, '_t.html');
  for (const c of DATA.campagnes) for (const f of FORMATEN) {
    await p.setViewportSize({ width: f.w, height: f.h });
    fs.writeFileSync(tmp, html(c, f)); await p.goto('file://' + tmp); await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(UIT, `${c.id}-${f.id}.jpg`), type: 'jpeg', quality: 86 });
  }
  // E-mailhandtekening (600 x 120 weergave, 2x)
  await p.setViewportSize({ width: 1200, height: 240 });
  fs.writeFileSync(tmp, `<!doctype html><meta charset=utf-8><style>@font-face{font-family:M;src:url(${FONT});font-weight:100 900}*{margin:0;box-sizing:border-box}
body{width:1200px;height:240px;overflow:hidden;font-family:M,sans-serif;background:#fff;display:flex;align-items:center;gap:40px;padding:0 40px;border-left:16px solid #f18a00}
img{height:150px}div{flex:1;color:#1f5c16}h1{font-size:44px;font-weight:800;line-height:1.15}p{font-size:30px;font-weight:600;color:#7a4500;margin-top:8px}</style>
<img src="${LOGO}" alt=""><div><h1>Wat levert verduurzamen jouw woning op?</h1><p>Doe de gratis Bespaarcheck →</p></div>`);
  await p.goto('file://' + tmp); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(UIT, 'mailhandtekening.png') });
  fs.unlinkSync(tmp); await b.close();
})();

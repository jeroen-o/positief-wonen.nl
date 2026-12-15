// Controleert alle pagina's: lokale 404's, JS-fouten, axe (WCAG 2.2 AA)
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const ROOT = process.argv[2]; const BASE = 'http://localhost:8765/positief-wonen.nl/';
const axeSrc = fs.readFileSync(path.join(__dirname, 'node_modules/axe-core/axe.min.js'), 'utf8');
const onlyPages = process.argv[3] ? process.argv[3].split(',') : null;

function pages(dir, rel = '') {
  let out = [];
  for (const f of fs.readdirSync(dir)) {
    if (f === '.git' || f === 'scripts' || f === 'node_modules' || f === 'wp-content' || f === 'wp-includes' || f === 'assets') continue;
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) out = out.concat(pages(p, rel + f + '/'));
    else if (f === 'index.html') out.push(rel);
  }
  return out;
}

(async () => {
  const list = onlyPages || pages(ROOT);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const summary = { broken: new Set(), jsErrors: [], axe: {} };
  for (const p of list) {
    const page = await ctx.newPage();
    page.on('response', r => { if (r.url().startsWith('http://localhost') && r.status() >= 400) summary.broken.add(r.status() + ' ' + r.url().replace(BASE, '') + '  (op ' + p + ')'); });
    page.on('pageerror', e => summary.jsErrors.push(p + ': ' + e.message.slice(0, 160)));
    await page.route(/formsubmit\.co/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":"true"}' }));
    try { await page.goto(BASE + p, { waitUntil: 'load', timeout: 30000 }); } catch (e) { summary.jsErrors.push(p + ': LOAD ' + e.message.slice(0, 100)); }
    await page.waitForTimeout(400);
    await page.addScriptTag({ content: axeSrc });
    const res = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes[0].target.join(' ') + ' | ' + (v.nodes[0].failureSummary || '').slice(0, 160) })));
    for (const v of res) { (summary.axe[v.id] = summary.axe[v.id] || { impact: v.impact, pages: 0, nodes: 0, ex: v.ex }); summary.axe[v.id].pages++; (summary.axe[v.id].list = summary.axe[v.id].list || []).push(p); summary.axe[v.id].nodes += v.n; }
    await page.close();
  }
  console.log('Pagina\'s:', list.length);
  console.log('\nKapotte lokale verwijzingen:', summary.broken.size); [...summary.broken].slice(0, 40).forEach(b => console.log('  ' + b));
  console.log('\nJS-fouten:', summary.jsErrors.length); [...new Set(summary.jsErrors)].slice(0, 15).forEach(e => console.log('  ' + e));
  console.log('\nAxe-overtredingen:'); for (const [id, v] of Object.entries(summary.axe)) console.log(`  ${id} [${v.impact}] ${v.pages} pag., ${v.nodes} el. — ${v.ex} [${v.list.join(', ')}]`);
  await browser.close();
})();

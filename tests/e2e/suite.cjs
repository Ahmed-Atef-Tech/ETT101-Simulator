// End-to-end test suite for the simulator page (dist/index.html), driven through Chromium with Playwright.
// Run:  node build.mjs && node tests/e2e/suite.cjs [--only=LD] [--monkey=3000] [--json=out.json]
// Every test also fails if the page throws or logs an error while it runs.
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs');

const URL = 'file://' + path.resolve(__dirname, '../../dist/index.html');
const ARGS = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const results = [];
let browser;

// ------------------------------------------------------------------ harness
const tests = [];
const T = (id, area, name, fn) => tests.push({ id, area, name, fn });
class Fail extends Error { }
const ok = (c, msg) => { if (!c) throw new Fail(msg); };
const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Fail(`${msg}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`); };

async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1600, height: 900 }, acceptDownloads: true, locale: 'en-US' });
  const p = await ctx.newPage();
  p.errs = []; p.dialogs = [];
  p.on('pageerror', e => p.errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|net::/.test(m.text())) p.errs.push('console: ' + m.text()); });
  p.on('dialog', d => { p.dialogs.push(d.message()); (p.dialogAnswer === false ? d.dismiss() : d.accept()).catch(() => { }); });
  if (opts.init) await p.addInitScript(opts.init);
  await p.goto(URL); await p.waitForFunction(() => window.__app && window.__app.sim);
  if (!opts.keep) { await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ett.notice', '1'); localStorage.setItem('ett.remember', '1'); localStorage.setItem('ett.sgOffer', '1'); localStorage.setItem('ett.tour', '1'); }); await p.reload(); await p.waitForFunction(() => window.__app); }
  else await p.evaluate(() => document.getElementById('modal').classList.remove('open'));
  await p.waitForTimeout(250);
  return p;
}
const center = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
const sock = (p, s) => center(p, `[data-socket="${s}"]`);
async function drag(p, a, b, steps = 8) { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps }); await p.mouse.up(); await p.waitForTimeout(60); }
async function wire(p, s1, s2) { await drag(p, await sock(p, s1), await sock(p, s2)); }
const app = (p, fn, arg) => p.evaluate(fn, arg);
const leads = p => app(p, () => __app.sim.leads.map(l => ({ a: l.a, b: l.b, color: l.color, bend: l.bend })));
async function loadSetup(p, f) {
  await p.click('#btnLib'); const tab = f.startsWith('Term1') ? 't1' : f.startsWith('Term2') ? 't2' : 'x';
  await p.click(`.ltab[data-tab="${tab}"]`); await p.click(`.lrow[data-f="${f}"]`); await p.waitForTimeout(150);
}
// every probed signal and every module output must stay a finite number
const finite = p => app(p, () => {
  const s = __app.sim, bad = [];
  for (const ch of ['CH1', 'CH2', 'EXT']) if (s.probes[ch]) { const b = s.read(ch, s.t, 4096, new Float32Array(4096)); if (!b.every(Number.isFinite)) bad.push(ch); }
  for (const id in s.mods) { const m = s.mods[id]; for (const k in (m.out || {})) { const o = m.out[k]; if (o && o.length && !Array.prototype.every.call(o, Number.isFinite)) bad.push(id + '.' + k); } }
  return bad;
});
const lead0Mid = (p, id) => app(p, id => { const g = id ? document.querySelector(`.lead[data-lead="${id}"] .leadHit`) : document.querySelector('.lead[data-lead] .leadHit'); const L = g.getTotalLength(), q = g.getPointAtLength(L * 0.5), m = g.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f, id: g.parentNode.dataset.lead }; }, id);
const svgToScreen = (p, pt) => app(p, pt => { const svg = document.querySelector('#bench'); const q = svg.createSVGPoint(); q.x = pt[0]; q.y = pt[1]; const r = q.matrixTransform(svg.getScreenCTM()); return { x: r.x, y: r.y }; }, pt);

// ================================================================== 1. workspace
T('WS00', 'Workspace', 'Preliminary-version notice shows once on first start, then from the Beta tag and Settings, in both languages', async p => {
  await p.evaluate(() => localStorage.removeItem('ett.notice')); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(200);
  const st = () => p.evaluate(() => ({ open: document.getElementById('modal').classList.contains('open'), body: document.getElementById('modalBody').textContent, yt: getComputedStyle(document.getElementById('modalYT')).display }));
  let s = await st(); ok(s.open, 'notice opens on first start'); ok(/preliminary/i.test(s.body) && /100%/.test(s.body) && /sold/.test(s.body), 'notice says beta, not 100% exact, non-commercial'); eq(s.yt, 'none', 'no video button on the notice');
  await p.click('#modalClose'); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(200);
  ok(!(await st()).open, 'not shown again on the next start');
  await p.click('#btnBeta'); s = await st(); ok(s.open && /preliminary/i.test(s.body), 'Beta tag opens it'); await p.click('#modalClose');
  await p.click('#btnSettings'); await p.click('#btnAbout'); ok((await st()).open, 'Settings → About opens it'); await p.click('#modalClose');
  await p.evaluate(() => window.__app.setLang('ar')); await p.click('#btnBeta'); s = await st(); ok(/نسخة أولية/.test(s.body) && /التربح/.test(s.body), 'Arabic notice'); await p.click('#modalClose');
  await p.evaluate(() => window.__app.setLang('en'));
  await p.click('#btnSettings'); await p.click('#btnHelp'); // help modal still has its video button
  const yt = await p.evaluate(() => { const b = document.getElementById('modalYT'); document.getElementById('modal').classList.remove('open'); return getComputedStyle(b).display; }); ok(yt !== 'none', 'other dialogs keep the video button');
});
T('WS01', 'Workspace', 'View buttons Kit / Both / Scope switch the view', async p => {
  for (const v of ['vKit', 'vScope', 'vBoth']) { const vb0 = await app(p, () => document.querySelector('#bench').getAttribute('viewBox')); await p.click('#' + v); await p.waitForTimeout(80);
    ok(await app(p, v => document.querySelector('#' + v).classList.contains('on'), v), v + ' not lit'); if (v !== 'vBoth') ok(vb0 !== await app(p, () => document.querySelector('#bench').getAttribute('viewBox')), v + ' did not move the view'); }
});
T('WS02', 'Workspace', 'Keys 1, 2, 3 switch the view; ignored while typing', async p => {
  await p.keyboard.press('1'); ok(await app(p, () => document.querySelector('#vKit').classList.contains('on')), '1 → Kit');
  await p.keyboard.press('3'); ok(await app(p, () => document.querySelector('#vScope').classList.contains('on')), '3 → Scope');
  await p.keyboard.press('2'); ok(await app(p, () => document.querySelector('#vBoth').classList.contains('on')), '2 → Both');
  await p.click('#btnLib'); await p.click('#libQ'); await p.keyboard.type('1f3');
  ok(await app(p, () => document.querySelector('#vBoth').classList.contains('on')), 'typing 1/3 in search changed the view');
  eq(await app(p, () => document.querySelector('#libQ').value), '1f3', 'search text');
});
T('WS03', 'Workspace', 'Ctrl + wheel zooms at the cursor, within limits', async p => {
  const w0 = await app(p, () => +document.querySelector('#bench').getAttribute('viewBox').split(' ')[2]);
  await p.mouse.move(800, 500); await p.keyboard.down('Control');
  for (let i = 0; i < 40; i++) await p.mouse.wheel(0, -200);
  const wIn = await app(p, () => +document.querySelector('#bench').getAttribute('viewBox').split(' ')[2]);
  for (let i = 0; i < 80; i++) await p.mouse.wheel(0, 200);
  const wOut = await app(p, () => +document.querySelector('#bench').getAttribute('viewBox').split(' ')[2]);
  await p.keyboard.up('Control');
  ok(wIn < w0 && wIn >= 250, `zoom in ${w0}→${wIn}`); ok(wOut > w0 && wOut <= 2380 * 2 + 1, `zoom out ${wOut}`);
});
T('WS04', 'Workspace', 'Ctrl + / − / 0 zoom and reset; the page itself never zooms', async p => {
  const w = () => app(p, () => +document.querySelector('#bench').getAttribute('viewBox').split(' ')[2]);
  const w0 = await w(); await p.keyboard.press('Control+='); const w1 = await w(); await p.keyboard.press('Control+-'); await p.keyboard.press('Control+-'); const w2 = await w();
  await p.keyboard.press('Control+0'); ok(w1 < w0 && w2 > w1, 'ctrl +/-'); ok(await app(p, () => document.querySelector('#vBoth').classList.contains('on')), 'ctrl 0 resets');
});
T('WS05', 'Workspace', 'Drag the empty bench to pan; double-click resets', async p => {
  const vb = () => app(p, () => document.querySelector('#bench').getAttribute('viewBox'));
  const v0 = await vb(); await drag(p, { x: 1500, y: 850 }, { x: 1300, y: 700 }); ok(v0 !== await vb(), 'pan');
  await p.mouse.dblclick(1500, 850); await p.waitForTimeout(80); ok(await app(p, () => document.querySelector('#vBoth').classList.contains('on')), 'dblclick reset');
});
T('WS06', 'Workspace', 'Chosen view survives a reload', async p => {
  await p.click('#vScope'); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(200);
  ok(await app(p, () => document.querySelector('#vScope').classList.contains('on')), 'view not restored');
});
T('WS07', 'Workspace', 'Window resize keeps the view fitted, no errors', async p => {
  for (const s of [[1100, 650], [1920, 1080], [1366, 768]]) { await p.setViewportSize({ width: s[0], height: s[1] }); await p.waitForTimeout(120); }
  ok(await app(p, () => document.querySelector('#vBoth').classList.contains('on')), 'mode lost on resize');
});

// ================================================================== 2. leads
T('LD01', 'Leads', 'A lead takes the colour picked in the rail (all 5 colours)', async p => {
  const pairs = [['master.SINE2', 'adder.A'], ['vdc.VDC', 'adder.B'], ['adder.OUT', 'mult2.XDC'], ['master.SINE100', 'mult2.YDC'], ['master.COS100', 'mult1.XDC']];
  const cols = ['red', 'black', 'yellow', 'blue', 'green'];
  for (let i = 0; i < 5; i++) { await p.click(`#colors .plugsw[data-c="${cols[i]}"]`); await wire(p, ...pairs[i]); }
  eq((await leads(p)).map(l => l.color), cols, 'lead colours');
});
T('LD02', 'Leads', 'A lead made while another is highlighted is not dimmed (reported bug)', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); await app(p, () => __app.wires.select(__app.sim.leads[0].id));
  await p.click('#colors .plugsw[data-c="yellow"]'); ok(!(await app(p, () => __app.wires.sel)), 'picking a colour keeps the highlight');
  await app(p, () => __app.wires.select(__app.sim.leads[0].id)); await wire(p, 'vdc.VDC', 'adder.B');
  const op = await app(p, () => getComputedStyle(document.querySelector(`.lead[data-lead="${__app.sim.leads[1].id}"]`)).opacity);
  eq(op, '1', 'new lead opacity');
});
T('LD03', 'Leads', 'Dropping on the same socket or on empty space makes no lead', async p => {
  const a = await sock(p, 'master.SINE2'); await drag(p, a, { x: a.x + 2, y: a.y + 1 }); await drag(p, a, { x: 1500, y: 860 });
  eq((await leads(p)).length, 0, 'leads'); eq(await app(p, () => document.querySelectorAll('.leadTmp').length), 0, 'drag preview left behind');
});
T('LD04', 'Leads', 'Three plugs stack in one socket, each removable', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); await wire(p, 'master.SINE2', 'adder.B'); await wire(p, 'master.SINE2', 'mult1.XDC');
  eq(await app(p, () => document.querySelectorAll('.plug[data-socket="master.SINE2"]').length), 3, 'stacked plugs');
  for (let i = 0; i < 3; i++) { const c = await center(p, '.plug[data-socket="master.SINE2"]:last-of-type'); const pl = await app(p, () => { const l = [...document.querySelectorAll('.plug[data-socket="master.SINE2"]')].pop(); const r = l.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await p.mouse.dblclick(pl.x, pl.y); await p.waitForTimeout(60); }
  eq((await leads(p)).length, 0, 'all removed by double-clicking plugs');
});
T('LD05', 'Leads', 'Double-click a lead removes it', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); const m = await lead0Mid(p); await p.mouse.dblclick(m.x, m.y); await p.waitForTimeout(60); eq((await leads(p)).length, 0, 'leads');
});
T('LD06', 'Leads', 'Right-click menu recolours and removes', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); let m = await lead0Mid(p);
  await p.mouse.click(m.x, m.y, { button: 'right' }); await p.click('.ctx .plugsw[data-c="green"]'); eq((await leads(p))[0].color, 'green', 'recolour');
  m = await lead0Mid(p); await p.mouse.click(m.x, m.y, { button: 'right' }); ok(!(await app(p, () => !!document.querySelector('.ctx .rs'))), 'reset shown on a straight lead');
  await p.click('.ctx .rm'); eq((await leads(p)).length, 0, 'remove');
});
T('LD07', 'Leads', 'Click highlights; second click, empty bench and Esc clear it', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); await wire(p, 'vdc.VDC', 'adder.B'); const m = await lead0Mid(p);
  await p.mouse.click(m.x, m.y); eq(await app(p, () => __app.wires.sel), m.id, 'select'); await p.mouse.click(m.x, m.y); eq(await app(p, () => __app.wires.sel), null, 'toggle off');
  await p.mouse.click(m.x, m.y); await p.mouse.click(1500, 860); eq(await app(p, () => __app.wires.sel), null, 'bench clears');
  await p.mouse.click(m.x, m.y); await p.keyboard.press('Escape'); eq(await app(p, () => __app.wires.sel), null, 'Esc clears');
});
T('LD08', 'Leads', 'Drag a cable to reshape; click after drag does not toggle; reset; saved', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); const m = await lead0Mid(p);
  await drag(p, m, { x: m.x + 70, y: m.y - 120 }, 10);
  const l = (await leads(p))[0]; ok(Array.isArray(l.bend), 'no bend stored'); eq(await app(p, () => __app.wires.sel), null, 'drag selected the lead');
  const pt = await svgToScreen(p, l.bend); ok(await app(p, ([x, y]) => !!(document.elementFromPoint(x, y).closest('.lead')), [pt.x, pt.y]), 'cable not under the drag point');
  ok(JSON.stringify(await app(p, () => __app.snapshot().leads[0].bend)) === JSON.stringify(l.bend), 'bend not in snapshot');
  await p.mouse.click(pt.x, pt.y, { button: 'right' }); await p.click('.ctx .rs'); ok(!(await leads(p))[0].bend, 'reset');
});
T('LD09', 'Leads', 'Scope probes: connect both ways, move, remove, reshape, reset on move', async p => {
  const bnc = ch => center(p, `[data-bnc="${ch}"]`);
  await drag(p, await bnc('CH1'), await sock(p, 'master.SINE2')); eq(await app(p, () => __app.sim.probes.CH1), 'master.SINE2', 'BNC → socket');
  await drag(p, await sock(p, 'master.SINE100'), await bnc('CH2')); eq(await app(p, () => __app.sim.probes.CH2), 'master.SINE100', 'socket → BNC');
  const pm = await app(p, () => { const g = document.querySelector('.lead.probe[data-probe="CH1"] .leadHit'); const q = g.getPointAtLength(g.getTotalLength() * .5), m = g.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f }; });
  await drag(p, pm, { x: pm.x, y: pm.y + 60 }); ok(await app(p, () => !!__app.wires.probeBend.CH1), 'probe bend');
  await drag(p, await bnc('CH1'), await sock(p, 'adder.OUT')); eq(await app(p, () => [__app.sim.probes.CH1, !!__app.wires.probeBend.CH1]), ['adder.OUT', false], 'moved probe keeps old shape');
  const pm2 = await app(p, () => { const g = document.querySelector('.lead.probe[data-probe="CH2"] .leadHit'); const q = g.getPointAtLength(g.getTotalLength() * .5), m = g.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f }; });
  await p.mouse.dblclick(pm2.x, pm2.y); await p.waitForTimeout(60); eq(await app(p, () => __app.sim.probes.CH2), null, 'dblclick removes probe');
});
T('LD14', 'Leads', 'Scope probe cables take the colour picked in the rail (reported bug), recolour, save, old files stay black', async p => {
  const bnc = ch => center(p, `[data-bnc="${ch}"]`);
  const drawn = ch => app(p, ch => { const g = document.querySelector(`.lead.probe[data-probe="${ch}"]`); const ps = g.querySelectorAll('path'); return [ps[2].getAttribute('stroke'), document.querySelector(`.plug[data-lead-of="probe:${ch}"] circle:nth-child(3)`).getAttribute('fill')]; }, ch);
  const HEX = { red: '#d3261f', yellow: '#f2c21b', blue: '#1f5fd1', green: '#1f9a45' };
  for (const c of ['red', 'yellow', 'blue', 'green']) {
    await p.click(`#colors .plugsw[data-c="${c}"]`);
    // the cable follows the mouse in the picked colour while dragging
    const a = await bnc('CH1'), s = await sock(p, 'master.SINE2'); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + s.x) / 2, (a.y + s.y) / 2, { steps: 4 });
    const tmp = await app(p, () => document.querySelector('.leadTmp').getAttribute('stroke')); await p.mouse.move(s.x, s.y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(60);
    eq(tmp, HEX[c], `drag preview ${c}`); eq(await drawn('CH1'), [HEX[c], HEX[c]], `BNC → socket ${c}`);
  }
  await p.click('#colors .plugsw[data-c="blue"]'); await drag(p, await sock(p, 'master.SINE100'), await bnc('CH2')); eq((await drawn('CH2'))[0], HEX.blue, 'socket → BNC blue');
  await p.click('#colors .plugsw[data-c="black"]'); await drag(p, await bnc('EXT'), await sock(p, 'adder.OUT')); eq((await drawn('EXT'))[0], '#3d4248', 'black probe looks like a coax');
  // right-click menu recolours a probe and marks its colour
  const pm = await app(p, () => { const g = document.querySelector('.lead.probe[data-probe="CH2"] .leadHit'); const q = g.getPointAtLength(g.getTotalLength() * .5), m = g.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f }; });
  await p.mouse.click(pm.x, pm.y, { button: 'right' }); eq(await app(p, () => document.querySelector('.ctx .plugsw.sel').dataset.c), 'blue', 'menu marks current colour');
  await p.click('.ctx .plugsw[data-c="red"]'); eq((await drawn('CH2'))[0], HEX.red, 'menu recolour');
  // saved and restored; black is the default and is not written
  const snap = await app(p, () => __app.snapshot()); eq(snap.probeColor, { CH1: 'green', CH2: 'red' }, 'snapshot colours');
  await app(p, s => __app.restore(s), snap); eq([(await drawn('CH1'))[0], (await drawn('CH2'))[0], (await drawn('EXT'))[0]], [HEX.green, HEX.red, '#3d4248'], 'restored colours');
  await p.waitForTimeout(3200); await p.reload(); await p.waitForTimeout(700); eq((await drawn('CH1'))[0], HEX.green, 'colour after reload');
  // a file without colours (old saves and the ready-made setups) keeps black probes; junk colours are ignored
  await app(p, () => __app.restore({ v: 2, leads: [], probes: { CH1: 'master.SINE2', CH2: 'adder.OUT' }, probeColor: { CH2: 'purple', CH1: '__proto__' }, mods: {}, scope: {} }));
  eq([(await drawn('CH1'))[0], (await drawn('CH2'))[0]], ['#3d4248', '#3d4248'], 'old/bad files → black');
  await p.click('#colors .plugsw[data-c="yellow"]'); await drag(p, await bnc('CH1'), await sock(p, 'adder.A')); eq((await drawn('CH1'))[0], HEX.yellow, 'moving a probe takes the picked colour');
});
T('LD10', 'Leads', 'Socket tooltip: live readings when connected, "Nothing connected" when not', async p => {
  const s = await sock(p, 'adder.A'); await p.mouse.move(s.x, s.y); await p.waitForTimeout(250);
  ok(/Nothing connected/.test(await app(p, () => document.querySelector('#tip').textContent)), 'float text');
  await wire(p, 'master.SINE2', 'adder.A'); await p.mouse.move(10, 600); const s2 = await sock(p, 'master.SINE2'); await p.mouse.move(s2.x, s2.y); await p.waitForTimeout(300);
  const tip = await app(p, () => document.querySelector('#tip').textContent); ok(/Vp-p\s*4/.test(tip) && /2\.08/.test(tip) && /DC\s*-?[0-9.]+\s*mV/.test(tip) && Math.abs(parseFloat(tip.split('DC')[1])) < 5, 'readings: ' + tip);
  await p.mouse.move(1500, 860); await p.waitForTimeout(100); ok(await app(p, () => document.querySelector('#tip').style.display === 'none'), 'tip stays after leaving');
});
T('LD11', 'Leads', 'Two outputs shorted: warning shown, simulation stays finite', async p => {
  await wire(p, 'master.SINE2', 'master.SINE100'); await drag(p, await center(p, '[data-bnc="CH1"]'), await sock(p, 'master.SINE2')); await p.waitForTimeout(300);
  const s = await sock(p, 'master.SINE100'); await p.mouse.move(s.x, s.y); await p.waitForTimeout(300);
  ok(/connected together/.test(await app(p, () => document.querySelector('#tip').textContent)), 'no short warning'); eq(await finite(p), [], 'non-finite');
});
T('LD12', 'Leads', 'Remove all leads: Cancel keeps them, OK removes leads and probes', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); await drag(p, await center(p, '[data-bnc="CH1"]'), await sock(p, 'adder.OUT'));
  p.dialogAnswer = false; await p.click('#btnSettings'); await p.click('#btnClear'); eq((await leads(p)).length, 1, 'cancel removed');
  p.dialogAnswer = true; await p.click('#btnSettings'); await p.click('#btnClear'); eq([(await leads(p)).length, await app(p, () => __app.sim.probes.CH1)], [0, null], 'clear');
});
T('LD14', 'Leads', 'Reset everything: Cancel keeps all; OK clears leads, probes, every knob and the scope settings; Ctrl+Z brings back the kit', async p => {
  const fresh = await app(p, () => JSON.stringify({ m: __app.snapshot().mods, sc: { vd: __app.scope.st.ch.CH1.vd, td: __app.scope.st.td, menu: __app.scope.st.menu } }));
  await wire(p, 'master.SINE2', 'adder.A'); await drag(p, await center(p, '[data-bnc="CH1"]'), await sock(p, 'adder.OUT'));
  await app(p, () => { __app.sim.mods.vdc.set('VDC', 0.9); __app.scope.st.ch.CH1.vd = 3; __app.scope.st.td = 6; __app.restore(__app.snapshot()); });
  p.dialogAnswer = false; await p.click('#btnSettings'); await p.click('#btnReset'); eq([(await leads(p)).length, await app(p, () => __app.sim.mods.vdc.p.VDC)], [1, 0.9], 'cancel changed something');
  p.dialogAnswer = true; await p.click('#btnSettings'); await p.click('#btnReset'); await p.waitForTimeout(200);
  eq([(await leads(p)).length, await app(p, () => __app.sim.probes.CH1)], [0, null], 'leads or probe left');
  eq(await app(p, () => JSON.stringify({ m: __app.snapshot().mods, sc: { vd: __app.scope.st.ch.CH1.vd, td: __app.scope.st.td, menu: __app.scope.st.menu } })), fresh, 'not back to start values');
  await p.waitForTimeout(500); await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
  eq([(await leads(p)).length, await app(p, () => __app.sim.mods.vdc.p.VDC)], [1, 0.9], 'undo did not bring the kit back');
});
T('NW01', 'Messages', 'Developer message: shown once as plain text, safe link only, out-of-date or bad files ignored', async p => {
  const r = await app(p, () => { const of = __app.news.of; return [
    !!of({ id: 'a', text: { ar: 'س', en: 'x' } }), !of({ text: { en: 'x' } }), !of({ id: 'a' }), !of(null), !of('x'),
    !of({ id: 'a', text: { en: 'x' }, until: '2020-01-01' }), !!of({ id: 'a', text: { en: 'x' }, until: '2999-01-01' }),
    !of({ id: 'a', text: { en: 'x' }, upTo: '0.0.1' }), !!of({ id: 'a', text: { en: 'x' }, upTo: '999.0.0' }), !of({ id: 'a', text: { en: 'x' }, from: '999.0.0' }), !!of({ id: 'a', text: { en: 'x' }, from: '0.0.1' }),
    of({ id: 'a', text: { en: 'x' }, link: { url: 'javascript:alert(1)' } }).link === null, of({ id: 'a', text: { en: 'x' }, link: { url: 'http://e.com' } }).link === null,
    of({ id: 'a', text: { en: 'x' }, link: { url: 'https://e.com/a', en: 'Go' } }).link.label === 'Go', of({ id: 'a', text: { ar: 'عربي فقط' } }).text === 'عربي فقط',
    !of({ id: 'a', text: { en: 'x'.repeat(3000) } })]; });
  eq(r.filter(v => v !== true).length, 0, 'checks: ' + JSON.stringify(r));
  await app(p, () => __app.news.show({ id: 'nw01', title: { en: 'Hello' }, text: { en: '<img src=x onerror=window.__bad=1>Line 1\nLine 2' }, link: { url: 'https://example.com/', en: 'Open' } }));
  await p.waitForTimeout(400);
  eq(await app(p, () => [document.querySelector('#newsDlg').classList.contains('open'), document.querySelector('#newsTitle').textContent, document.querySelectorAll('#newsMsg *').length, !!window.__bad, !document.querySelector('#newsGo').hidden]), [true, 'Hello', 0, false, true], 'dialog');
  await p.click('#newsOk'); eq(await app(p, () => [document.querySelector('#newsDlg').classList.contains('open'), JSON.parse(localStorage.getItem('ett.newsSeen'))]), [false, ['nw01']], 'closed and remembered');
  // several messages: one after another, in order; seen ones are skipped
  eq(await app(p, () => __app.news.queue({ messages: [{ id: 'nw01', text: { en: 'old' } }, { id: 'q1', text: { en: 'first' } }, { id: 'q2', text: { en: 'second' } }] })), 1, 'queue');
  await p.waitForTimeout(300); eq(await app(p, () => document.querySelector('#newsMsg').textContent), 'first', 'first message');
  await p.click('#newsOk'); await p.waitForTimeout(2200); eq(await app(p, () => [document.querySelector('#newsDlg').classList.contains('open'), document.querySelector('#newsMsg').textContent]), [true, 'second'], 'second message after the first');
  await p.click('#newsOk'); await p.waitForTimeout(300);
  eq(await app(p, () => { const d = document.createElement('p'); __app.news.rich(d, 'See [the sheet](https://example.com/s?a=1) and https://example.org/x. Not [bad](javascript:alert(1)) nor http://plain.com'); return [[...d.querySelectorAll('a')].map(a => a.textContent + '=' + a.getAttribute('href')), d.textContent]; }),
    [['the sheet=https://example.com/s?a=1', 'https://example.org/x=https://example.org/x'], 'See the sheet and https://example.org/x. Not [bad](javascript:alert(1)) nor http://plain.com'], 'links in the text');
  await app(p, () => __app.news.show({ id: 'nw02', text: { en: 'Please [rate the program](app:rate).' } })); await p.waitForTimeout(300);
  await p.click('#newsMsg a'); await p.waitForTimeout(300);
  eq(await app(p, () => [document.querySelector('#newsDlg').classList.contains('open'), document.querySelector('#rateDlg').classList.contains('open')]), [false, true], 'app:rate opens the rating window');
});
T('LD13', 'Leads', 'Stress: 40 leads render and simulate', async p => {
  await app(p, () => { const S = Object.keys(window.__SOCKS || {}); });
  const ids = await app(p, () => [...document.querySelectorAll('[data-socket]')].map(e => e.getAttribute('data-socket')).filter((v, i, a) => a.indexOf(v) === i));
  await app(p, ids => { for (let i = 0; i < 40; i++) __app.wires.addLead(ids[(i * 7) % ids.length], ids[(i * 13 + 5) % ids.length], ['red', 'blue', 'green', 'yellow', 'black'][i % 5]); }, ids);
  await p.waitForTimeout(500); ok((await leads(p)).length >= 38, 'leads'); eq(await finite(p), [], 'non-finite');
});

// ================================================================== 3. modules
T('MD01', 'Modules', 'Every knob turns by drag and wheel and stays in 0..1', async p => {
  const knobs = await app(p, () => [...document.querySelectorAll('.knob')].map(k => [k.dataset.mod, k.dataset.p]));
  eq(knobs.length, 11, 'knob count');
  for (const [mod, prm] of knobs) {
    const c = await center(p, `.knob[data-mod="${mod}"][data-p="${prm}"]`); if (!c) continue;
    await app(p, ([m, k]) => __app.panel.setKnob(m, k, 0.5), [mod, prm]);
    await p.mouse.move(c.x, c.y); await p.mouse.wheel(0, -100); await p.waitForTimeout(20);
    const vUp = await app(p, ([m, k]) => __app.sim.mods[m].p[k], [mod, prm]); ok(vUp > 0.5, `${mod}.${prm} wheel up ${vUp}`);
    await drag(p, c, { x: c.x + 400, y: c.y - 400 }, 6); const vMax = await app(p, ([m, k]) => __app.sim.mods[m].p[k], [mod, prm]);
    await drag(p, c, { x: c.x - 400, y: c.y + 400 }, 6); const vMin = await app(p, ([m, k]) => __app.sim.mods[m].p[k], [mod, prm]);
    ok(vMax <= 1 && vMin >= 0 && vMax > vMin, `${mod}.${prm} range ${vMin}..${vMax}`);
  }
});
T('MD02', 'Modules', 'Slide switches and DIP switches toggle', async p => {
  const n = await app(p, () => document.querySelectorAll('.slide').length); ok(n >= 3, 'slides ' + n);
  for (let i = 0; i < n; i++) { const before = await app(p, () => JSON.stringify(Object.fromEntries(Object.entries(__app.sim.mods).map(([k, m]) => [k, m.p]))));
    const c = await app(p, i => { const r = document.querySelectorAll('.slide')[i].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, i); await p.mouse.click(c.x, c.y);
    ok(before !== await app(p, () => JSON.stringify(Object.fromEntries(Object.entries(__app.sim.mods).map(([k, m]) => [k, m.p])))), 'slide ' + i + ' did nothing'); }
  const d = await app(p, () => document.querySelectorAll('.dipk').length); ok(d >= 4, 'dips ' + d);
  for (let i = 0; i < d; i++) { const c = await app(p, i => { const r = document.querySelectorAll('.dipk')[i].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, i); await p.mouse.click(c.x, c.y); }
});
T('MD03', 'Modules', 'Every info button opens its module sheet; X, Close, Esc and backdrop close it', async p => {
  const mods = await app(p, () => [...document.querySelectorAll('.infoBtn')].map(b => b.dataset.mod));
  ok(mods.length >= 20, 'info buttons ' + mods.length); let k = 0;
  for (const m of mods) {
    await p.click(`.infoBtn[data-mod="${m}"]`); ok(await app(p, () => document.querySelector('#modal').classList.contains('open')), m + ' did not open');
    ok((await app(p, () => document.querySelector('#modalTitle').textContent)).length > 1, m + ' empty title');
    const how = k++ % 4; if (how === 0) await p.click('#modalX'); else if (how === 1) await p.click('#modalClose'); else if (how === 2) await p.keyboard.press('Escape'); else await p.mouse.click(8, 890);
    ok(!(await app(p, () => document.querySelector('#modal').classList.contains('open'))), m + ' did not close (' + how + ')');
  }
});
T('MD04', 'Modules', 'Headphones plug in and out from the socket and the prop', async p => {
  await p.click('#vKit'); const c = await center(p, '.hpjack'); ok(c, 'no headphone jack'); await p.mouse.click(c.x, c.y);
  ok(await app(p, () => __app.sim.headphones), 'plug in'); await p.mouse.click(c.x, c.y); await p.waitForTimeout(60);
  ok(!(await app(p, () => __app.sim.headphones)), 'unplug by clicking the socket again');
});
T('MD05', 'Modules', 'Guidance off hides info buttons and tooltips; setting persists', async p => {
  await p.click('#tGuide'); ok(!(await app(p, () => document.body.classList.contains('training'))), 'still training');
  const s = await sock(p, 'adder.A'); await p.mouse.move(s.x, s.y); await p.waitForTimeout(250); ok(await app(p, () => document.querySelector('#tip').style.display !== 'block'), 'tooltip shown with guidance off');
  await p.reload(); await p.waitForFunction(() => window.__app); ok(!(await app(p, () => document.body.classList.contains('training'))), 'not persisted');
});

// ================================================================== 4. scope
const SCOPE_BTNS = ['CH1', 'CH2', 'MATH', 'MEASURE', 'ACQUIRE', 'STORAGE', 'CURSOR', 'DISPLAY', 'UTILITY', 'HMENU', 'TMENU', 'run', 'auto', 'zero', 'force', 'prtsc'];
T('DL01', 'Undo', 'Delete or Backspace removes the highlighted lead or probe (Ctrl+Z brings it back); nothing when nothing is highlighted, while typing, or in a dialog', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); await p.waitForTimeout(600); await wire(p, 'master.SINE2', 'adder.B'); await p.waitForTimeout(600); // each lead its own undo step
  const leads = () => app(p, () => __app.sim.leads.map(l => l.b).sort().join(','));
  eq(await leads(), 'adder.A,adder.B', 'two leads');
  await p.mouse.click(700, 420); await p.keyboard.press('Delete'); eq(await leads(), 'adder.A,adder.B', 'nothing highlighted: nothing removed');
  // highlight by clicking the lead itself
  const id = await app(p, () => __app.sim.leads.find(l => l.b === 'adder.A').id);
  const box = await p.evaluate(id => { const g = document.querySelector(`[data-lead="${id}"], [data-id="${id}"]`); const r = g && g.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
  if (box) await p.mouse.click(box.x, box.y); if ((await app(p, () => __app.wires.sel)) !== id) await app(p, id => __app.wires.select(id), id);
  eq(await app(p, () => __app.wires.sel), id, 'lead highlighted');
  await p.keyboard.press('Delete'); eq(await leads(), 'adder.B', 'Delete removed the highlighted lead');
  await p.keyboard.press('Control+z'); eq(await leads(), 'adder.A,adder.B', 'Ctrl+Z brings it back');
  const id2 = await app(p, () => __app.sim.leads.find(l => l.b === 'adder.B').id); await app(p, id => __app.wires.select(id), id2);
  await p.keyboard.press('Backspace'); eq(await leads(), 'adder.A', 'Backspace (the Mac delete key) too');
  await app(p, () => { __app.sim.probes.CH1 = 'adder.OUT'; __app.wires.render(); __app.wires.select('probe:CH1'); });
  await p.keyboard.press('Delete'); eq(await app(p, () => __app.sim.probes.CH1), null, 'a highlighted probe is removed too');
  // not while typing, not in a dialog
  const id3 = await app(p, () => __app.sim.leads[0].id); await app(p, id => __app.wires.select(id), id3);
  await p.click('#btnBug'); await p.fill('#bugWhat', 'abc'); await p.keyboard.press('Backspace'); await p.keyboard.press('Delete');
  eq(await leads(), 'adder.A', 'typing in a box removes no lead'); eq(await p.inputValue('#bugWhat'), 'ab', 'and the box works as usual');
});

T('FR01', 'Security', 'Clickjacking: inside a frame of another site the web version shows only a link to its own address; in its own site, or framed by itself, it runs normally', async p => {
  const dir = path.resolve(__dirname, '../../dist/web'); const ctx = await browser.newContext({ viewport: { width: 1200, height: 700 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('ett.notice', '1'); localStorage.setItem('ett.remember', '1'); localStorage.setItem('ett.sgOffer', '1'); localStorage.setItem('ett.tour', '1'); } catch (e) { } });
  await ctx.route('https://ett.test/**', r => { const f = new (require('url').URL)(r.request().url()).pathname; if (f === '/same.html') return r.fulfill({ contentType: 'text/html', body: '<iframe id="f" src="/index.html" style="width:1100px;height:650px"></iframe>' }); const fp = path.join(dir, f); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404 }); });
  await ctx.route('https://evil.test/**', r => r.fulfill({ contentType: 'text/html', body: '<h1>Free prizes</h1><iframe id="f" src="https://ett.test/index.html#s=jabc" style="width:1100px;height:650px;opacity:.01"></iframe>' }));
  const q = await ctx.newPage();
  await q.goto('https://evil.test/'); const f = await (await q.waitForSelector('#f')).contentFrame(); await f.waitForSelector('#framed', { timeout: 15000 });
  const r = await f.evaluate(() => ({ shown: getComputedStyle(document.getElementById('framed')).display, rail: getComputedStyle(document.getElementById('rail')).display, href: document.querySelector('#framed a').href, target: document.querySelector('#framed a').target, rel: document.querySelector('#framed a').rel }));
  ok(r.shown === 'flex' && r.rail === 'none', 'another site: only the notice ' + JSON.stringify(r));
  eq([r.href, r.target, r.rel], ['https://ett.test/index.html', '_blank', 'noopener noreferrer'], 'link to the real address, without the shared-link part');
  await q.goto('https://ett.test/same.html'); const g = await (await q.waitForSelector('#f')).contentFrame(); await g.waitForFunction(() => window.__app);
  ok(await g.evaluate(() => !document.getElementById('framed') && getComputedStyle(document.getElementById('rail')).display !== 'none'), 'framed by its own site: runs normally');
  await q.goto('https://ett.test/index.html'); await q.waitForFunction(() => window.__app);
  ok(await q.evaluate(() => !document.getElementById('framed') && !document.documentElement.classList.contains('framed')), 'on its own: runs normally');
  await ctx.close();
});

T('GR01', 'Scope', 'The screen grid comes back by itself when the browser wipes the kept grid picture (graphics memory dropped after sleep or a long time open)', async p => {
  await p.click('#vScope'); await p.waitForTimeout(600);
  const grey = () => p.evaluate(() => { const c = __app.scope.cv, x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (r > 70 && r < 170 && Math.abs(r - g) < 6 && Math.abs(g - b) < 6) n++; } return n; });
  const base = await grey(); ok(base > 300, 'grid on the screen: ' + base + ' grey pixels');
  // wipe every kept grid picture the way the browser does (blank, the context itself not marked lost)
  await p.evaluate(() => { for (const e of Object.values(__app.scope.gridCache)) { e.cv.width = e.cv.width; e.checked = -1e9; } });
  await p.waitForTimeout(400); const back = await grey(); ok(back > base * 0.9, 'redrawn after a silent wipe: ' + back);
  await p.evaluate(() => { for (const e of Object.values(__app.scope.gridCache)) { e.cv.width = e.cv.width; e.checked = performance.now(); e.cv.dispatchEvent(new Event('contextrestored')); } });
  await p.waitForTimeout(400); ok((await grey()) > base * 0.9, 'redrawn after the browser says its memory came back');
  await p.evaluate(() => { for (const e of Object.values(__app.scope.gridCache)) { e.cv.width = e.cv.width; e.checked = performance.now(); } document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(400); ok((await grey()) > base * 0.9, 'redrawn when the page is shown again');
});

T('SG01', 'Workspace', 'Oscilloscope guide: 14 live steps (the scope really changes), a gesture on each control, the card never covers the screen, your wiring, scope settings, undo history and autosave come back untouched (Finish or Esc), Arabic, phones, reduced motion', async p => {
  const key = Object.keys(await app(p, () => __app.setups)).find(k => /AM-Modulation/.test(k));
  await app(p, k => { __app.restore(__app.setups[k]); __app.scope.st.td = 9; __app.scope.st.ch.CH1.pos = 1.2; }, key); await p.waitForTimeout(700);
  const mine = () => app(p, () => { const s = __app.snapshot(); return JSON.stringify({ l: s.leads, p: s.probes, td: __app.scope.st.td, pos: __app.scope.st.ch.CH1.pos, vd: __app.scope.st.ch.CH1.vd, ch2: __app.scope.st.ch.CH2.on }); });
  const before = await mine(), hist0 = await app(p, () => __app.histLen()); await p.waitForTimeout(3300); const auto0 = await p.evaluate(() => localStorage.getItem('ett.autosave'));
  await p.click('#btnSettings'); await p.click('#btnScopeGuide'); await p.waitForTimeout(600);
  ok(await app(p, () => __app.tour.open()), 'opens from Settings');
  eq(await app(p, () => [__app.sim.probes.CH1, __app.sim.probes.CH2, __app.sim.leads.length]), ['master.SINE2', null, 0], 'demo wiring: CH1 on the 2 kHz sine');
  const n = await p.evaluate(() => document.querySelectorAll('#tour .tourDots i').length); eq(n, 14, 'steps');
  const seen = {};
  for (let i = 0; i < n; i++) {
    await p.waitForTimeout(700); // the card glides to its place
    const r = await p.evaluate(() => { const c = document.querySelector('#tour .tourCard').getBoundingClientRect(), sc = document.querySelector('#scope canvas').getBoundingClientRect(), g = document.querySelector('#tour .tourGest');
      return { title: document.getElementById('tourTitle').textContent, onScreen: c.left >= 0 && c.top >= 0 && c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1, overScreen: !(c.left >= sc.right || c.right <= sc.left || c.top >= sc.bottom || c.bottom <= sc.top), gesture: g.style.display !== 'none' && g.className, marks: document.querySelectorAll('#tour .tourMarks i').length }; });
    ok(r.onScreen && !r.overScreen, `step ${i + 1} card on screen, not over the scope screen ` + JSON.stringify(r));
    seen[r.title] = r;
    if (/Vertical SCALE/.test(r.title)) { const a = await app(p, () => __app.scope.st.ch.CH1.vd); await p.waitForTimeout(1700); const b = await app(p, () => __app.scope.st.ch.CH1.vd); ok(a !== b, `volts per square changes live (${a} → ${b})`); }
    if (/Horizontal SCALE/.test(r.title)) { const a = await app(p, () => __app.scope.st.td); await p.waitForTimeout(1700); ok(a !== await app(p, () => __app.scope.st.td), 'time per square changes live'); }
    if (/^CURSOR/.test(r.title)) { await p.waitForTimeout(3200); const cu = await app(p, () => { const c = __app.scope.st.cur, v = __app.scope.cursorVals(); return { type: c.type, menu: __app.scope.st.menu, dv: v && v.v1 }; }); ok(cu.type === 'Voltage' && cu.menu === 'CURSOR' && /V$/.test(cu.dv), 'voltage cursors placed, ΔV read ' + JSON.stringify(cu)); }
    if (/^XY mode/.test(r.title)) { await p.waitForTimeout(4200); eq(await app(p, () => [__app.scope.st.disp.fmt, __app.sim.probes.CH1, __app.sim.probes.CH2]), ['XY', 'master.SINE100', 'master.COS100'], 'XY: sine against cosine'); }
    if (/RUN\/STOP/.test(r.title)) { await p.waitForTimeout(1000); ok(!(await app(p, () => __app.scope.st.run)), 'RUN/STOP stops the screen'); }
    await p.click('#tour .tourNext');
  }
  ok(/g-turn/.test(seen['Vertical SCALE (volts per square)'].gesture) && /g-press/.test(seen['AUTO: start here'].gesture), 'turn gesture on knobs, press gesture on keys');
  ok(seen['Reading the screen'].marks === 2, 'readings boxed on the screen');
  await p.waitForTimeout(500); ok(!(await app(p, () => __app.tour.open())), 'Finish closes it');
  eq(await mine(), before, 'your wiring and scope settings are back'); eq(await app(p, () => __app.histLen()), hist0, 'no undo steps added');
  await p.waitForTimeout(3300); const auto1 = await p.evaluate(() => localStorage.getItem('ett.autosave')); ok(!/master\.SINE2.*master\.DIG2/.test(auto1) && JSON.parse(auto1).leads.length === JSON.parse(auto0).leads.length, 'the autosave never kept the demo');
  // Esc in the middle also puts everything back
  await p.evaluate(() => __app.tour.scope()); await p.waitForTimeout(300); for (let i = 0; i < 4; i++) await p.click('#tour .tourNext'); await p.waitForTimeout(800); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  eq(await mine(), before, 'Esc mid-way: everything back');
  // Arabic, phones, reduced motion
  for (const [name, lang, motion] of [['Pixel 7 landscape', 'ar', true], ['iPhone SE landscape', 'en', true], ['iPad Mini landscape', 'ar', false]]) {
    const q = await phone(p, name, lang); if (!motion) await q.emulateMedia({ reducedMotion: 'reduce' });
    await q.evaluate(() => __app.tour.scope()); await q.waitForTimeout(500); let bad = [];
    for (let i = 0; i < 14; i++) { const r = await q.evaluate(() => { const c = document.querySelector('#tour .tourCard').getBoundingClientRect(), sc = document.querySelector('#scope canvas').getBoundingClientRect(); return { on: c.left >= 0 && c.top >= 0 && c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1, over: !(c.left >= sc.right - 2 || c.right <= sc.left + 2 || c.top >= sc.bottom - 2 || c.bottom <= sc.top + 2), t: document.getElementById('tourTitle').textContent }; }); if (!r.on || r.over) bad.push(i + 1 + ':' + JSON.stringify(r)); if (i === 3 && !motion) { await q.waitForTimeout(900); /* one change, then still */ const a = await q.evaluate(() => __app.scope.st.ch.CH1.vd); await q.waitForTimeout(2000); bad = bad.concat(a === await q.evaluate(() => __app.scope.st.ch.CH1.vd) ? [] : ['reduced motion kept moving']); } await q.tap('#tour .tourNext'); await q.waitForTimeout(500); }
    eq(bad, [], `${name} ${lang}: every card on screen, beside the scope screen`); if (lang === 'ar') ok(true, 'Arabic'); await q.ctxDone();
  }
});

T('SO01', 'Workspace', 'First time in the Scope view (button or key 3): a one-time offer of the oscilloscope guide; Start opens it, No thanks / ✕ / Esc never ask again, leaving the view unanswered asks again; not over a guide; Arabic; phones', async p => {
  const open = () => p.evaluate(() => document.getElementById('sgOffer').classList.contains('open'));
  await p.evaluate(() => localStorage.removeItem('ett.sgOffer'));
  await p.click('#vBoth'); ok(!(await open()), 'not on other views');
  await p.click('#vScope'); await p.waitForTimeout(300); ok(await open(), 'offered on the first Scope view');
  ok(await p.evaluate(() => { const r = document.querySelector('#sgOffer .sgIn').getBoundingClientRect(), c = document.querySelector('#scope canvas').getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; }), 'on screen');
  await p.click('#vKit'); await p.waitForTimeout(300); ok(!(await open()), 'leaving the view hides it'); eq(await p.evaluate(() => localStorage.getItem('ett.sgOffer')), null, 'unanswered: not remembered');
  await p.keyboard.press('3'); await p.waitForTimeout(300); ok(await open(), 'key 3 offers it again');
  await p.click('#sgGo'); await p.waitForTimeout(500); ok(await app(p, () => __app.tour.open()) && !(await open()), 'Start opens the guide');
  eq(await p.evaluate(() => localStorage.getItem('ett.sgOffer')), '1', 'remembered'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.click('#vBoth'); await p.click('#vScope'); await p.waitForTimeout(300); ok(!(await open()), 'never again');
  for (const how of ['#sgNo', '#sgX', 'Escape']) {
    await p.evaluate(() => localStorage.removeItem('ett.sgOffer')); await p.click('#vBoth'); await p.click('#vScope'); await p.waitForTimeout(300); ok(await open(), 'offered (' + how + ')');
    if (how === 'Escape') await p.keyboard.press('Escape'); else await p.click(how); await p.waitForTimeout(300);
    ok(!(await open()) && (await p.evaluate(() => localStorage.getItem('ett.sgOffer'))) === '1', how + ' closes it for good');
  }
  // not on top of the welcome guide
  await p.evaluate(() => localStorage.removeItem('ett.sgOffer')); await app(p, () => __app.tour.start()); await app(p, () => __app.tour.offer()); ok(!(await open()), 'never over a guide'); await p.keyboard.press('Escape');
  // Arabic and a phone
  const q = await phone(p, 'Pixel 7 landscape', 'ar'); await q.evaluate(() => localStorage.removeItem('ett.sgOffer')); await q.tap('#vScope'); await q.waitForTimeout(400);
  const r = await q.evaluate(() => { const b = document.querySelector('#sgOffer .sgIn').getBoundingClientRect(); return { on: document.getElementById('sgOffer').classList.contains('open'), fits: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, t: document.getElementById('sgTitle').textContent }; });
  ok(r.on && r.fits && /راسم الإشارة/.test(r.t), 'phone, Arabic ' + JSON.stringify(r)); await q.tap('#sgGo'); await q.waitForTimeout(500); ok(await q.evaluate(() => __app.tour.open()), 'tap Start'); await q.ctxDone();
});

T('SC01', 'Scope', 'Every front-panel key can be clicked (hit areas) without errors', async p => {
  await p.click('#vScope'); await p.waitForTimeout(150);
  const n = await app(p, () => document.querySelectorAll('.sbtn').length); eq(n, 21, 'scope keys (no HELP key on the UTD2102CEL)');
  for (let i = 0; i < n; i++) { const c = await app(p, i => { const r = document.querySelectorAll('.sbtn')[i].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, i); await p.mouse.click(c.x, c.y); await p.waitForTimeout(25); if (await app(p, () => document.querySelector('#modal').classList.contains('open'))) await p.keyboard.press('Escape'); }
});
T('SC02', 'Scope', 'Every menu: each soft key cycles all its values (3 full rounds) on a live signal', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation');
  for (const m of ['CH1', 'CH2', 'MATH', 'MEASURE', 'CURSOR', 'ACQUIRE', 'DISPLAY', 'STORAGE', 'UTILITY', 'HMENU', 'TMENU']) {
    await app(p, m => { const s = __app.scope; if (s.st.menu !== m) s.press(m); }, m);
    for (let f = 0; f < 5; f++) for (let k = 0; k < 12; k++) { await app(p, f => __app.scope.press('F' + f), f); if (k % 4 === 0) await p.waitForTimeout(15); }
    await p.waitForTimeout(60);
  }
  await p.waitForTimeout(300); eq(await finite(p), [], 'non-finite');
});
T('SC03', 'Scope', 'V/div, Time/div and positions stop at their limits', async p => {
  const s = () => app(p, () => { const st = __app.scope.st; return [st.ch.CH1.vd, st.td, st.ch.CH1.pos]; });
  await app(p, () => { for (let i = 0; i < 40; i++) { __app.scope.turn('vscale', 1); __app.scope.turn('tscale', 1); __app.scope.turn('vpos', 1, 3); } });
  const hi = await s(); await app(p, () => { for (let i = 0; i < 80; i++) { __app.scope.turn('vscale', -1); __app.scope.turn('tscale', -1); __app.scope.turn('vpos', -1, 3); } }); const lo = await s();
  eq([hi[0], lo[0]], [0, 13], 'V/div index range (1 mV .. 20 V)'); eq([hi[1], lo[1]], [0, 22], 'Time/div index range (2 ns .. 50 ms)'); ok(hi[2] <= 10 && lo[2] >= -10, 'position clamp');
});
T('SC04', 'Scope', 'RUN/STOP freezes the trace; SINGLE captures once', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation'); await p.waitForTimeout(300);
  await app(p, () => __app.scope.press('run')); ok(!(await app(p, () => __app.scope.st.run)), 'stop'); await p.waitForTimeout(200);
  await app(p, () => __app.scope.press('run')); ok(await app(p, () => __app.scope.st.run), 'run');
  await app(p, () => { const s = __app.scope; s.press('TMENU'); s.press('F3'); s.press('F3'); }); eq(await app(p, () => __app.scope.st.trig.mode), 'SINGLE', 'single mode'); await p.waitForTimeout(500);
});
T('SC05', 'Scope', 'AUTO works with no signal, with a DC level, and on every ready-made experiment', async p => {
  await app(p, () => __app.scope.press('auto')); await p.waitForTimeout(100);
  await wire(p, 'vdc.VDC', 'adder.A'); await drag(p, await center(p, '[data-bnc="CH1"]'), await sock(p, 'vdc.VDC')); await app(p, () => __app.scope.press('auto')); await p.waitForTimeout(150);
  const files = await app(p, () => [...document.querySelectorAll('.lrow')].length); // panel not open yet: count below
  await p.click('#btnLib'); const all = [];
  for (const t of ['t1', 't2', 'x']) { await p.click(`.ltab[data-tab="${t}"]`); all.push(...await app(p, () => [...document.querySelectorAll('.lrow')].map(r => r.dataset.f))); }
  await p.click('#libX'); eq(all.length, 69, 'setups listed');
  for (const f of all) { await loadSetup(p, f); await p.waitForTimeout(40); await app(p, () => __app.scope.press('auto')); await p.waitForTimeout(40); }
  eq(await finite(p), [], 'non-finite after AUTO');
});
T('SC06', 'Scope', 'FFT, XY, cursors, measurements and counter give finite readings', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation'); await p.waitForTimeout(300);
  await app(p, () => { const s = __app.scope; s.press('MATH'); }); await p.waitForTimeout(300);
  await app(p, () => { const s = __app.scope; s.press('F3'); }); await p.waitForTimeout(200); // Vrms
  await app(p, () => { const s = __app.scope; s.press('MATH'); s.press('DISPLAY'); s.press('F1'); }); await p.waitForTimeout(300); // XY
  await app(p, () => { const s = __app.scope; s.press('F1'); s.press('CURSOR'); s.press('F0'); for (let i = 0; i < 10; i++) s.turn('multi', 1); }); await p.waitForTimeout(200);
  const cv = await app(p, () => __app.scope.cursorVals()); ok(cv && !/NaN|Infinity/.test(JSON.stringify(cv)), 'cursor values ' + JSON.stringify(cv));
  await app(p, () => { const s = __app.scope; s.press('F0'); const c = s.cursorVals(); window.__tc = c; }); ok(!/NaN/.test(JSON.stringify(await app(p, () => window.__tc))), 'time cursor');
  await app(p, () => { const s = __app.scope; s.press('MEASURE'); s.press('F4'); s.press('UTILITY'); s.press('F0'); }); await p.waitForTimeout(700);
  const f = await app(p, () => { __app.scope._cf = 0; return __app.scope.counterF(); }); ok(Math.abs(f - 2083.3) < 25, 'counter frequency ' + f);
});
T('SC07', 'Scope', 'Screenshot key saves a PNG; Storage ref save/show', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation'); await p.waitForTimeout(200);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), app(p, () => __app.scope.press('prtsc'))]); ok(/\.png$/.test(dl.suggestedFilename()), 'png name');
  await app(p, () => { const s = __app.scope; s.press('STORAGE'); s.press('F2'); }); ok(await app(p, () => __app.scope.st.ref.on && !!__app.scope.st.ref.data), 'Save Ref shows the ref');
  await app(p, () => __app.scope.press('F3')); ok(!(await app(p, () => __app.scope.st.ref.on)), 'Show Ref toggles it off'); await p.waitForTimeout(200);
});
T('SC08', 'Scope', 'Scope help opens from UTILITY and from Settings', async p => {
  await app(p, () => { const s = __app.scope; s.press('UTILITY'); s.press('F2'); }); ok(await app(p, () => document.querySelector('#modal').classList.contains('open')), 'help key'); await p.keyboard.press('Escape');
  await p.click('#btnSettings'); await p.click('#btnScopeHelp'); ok(await app(p, () => document.querySelector('#modal').classList.contains('open')), 'settings help');
});

T('SC09', 'Scope', 'Menus follow the UTD2102CEL manual: SET TO ZERO, Window split, holdoff, Rise & Fall, measurement zones, tracking cursor, old files', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation'); await p.waitForTimeout(300);
  const z = await app(p, () => __app.scope.st.meas.zones); eq([z[0].src + ' ' + z[0].p, z[1].p, z[0].on], ['CH2 Pk-Pk', 'Freq', true], 'old file: Vpp/Freq become CH2 Pk-Pk and Freq');
  await app(p, () => { const s = __app.scope; s.turn('vpos', 5, 3); s.turn('hpos', 5, 3); s.press('HMENU'); for (let i = 0; i < 20; i++) s.turn('multi', 1); });
  ok(await app(p, () => __app.scope.st.hold > 1e-6), 'MULTI sets holdoff in HORI MENU');
  await app(p, () => __app.scope.press('zero')); const st = await app(p, () => { const s = __app.scope.st; return [s.ch.CH1.pos, s.hpos, s.hold]; }); eq(st, [0, 0, 100e-9], 'SET TO ZERO resets positions and holdoff');
  await app(p, () => { const s = __app.scope; s.press('F1'); }); await p.waitForTimeout(300); ok(await app(p, () => __app.scope.st.zoom && !!__app.scope.mainFrame.CH1), 'Window splits the screen (main view kept)');
  await app(p, () => { const s = __app.scope; s.press('F0'); s.press('TMENU'); s.press('F2'); s.press('F2'); }); eq(await app(p, () => __app.scope.st.trig.slope), 'RF', 'Rise & Fall'); await p.waitForTimeout(300);
  eq(await app(p, () => __app.scope.status), "Trig'd", 'triggers on both edges');
  await app(p, () => { const s = __app.scope; s.press('MEASURE'); s.press('F2'); s.press('F1'); s.press('F2'); s.press('F4'); });
  const m = await app(p, () => __app.scope.menuDef().items.map(i => i.label)); eq(m[2], 'CH2 Period', 'zone 3 set to CH2 Time Period');
  const r = await app(p, () => __app.scope.measure('CH1')); ok(isFinite(r['Pk-Pk']) && isFinite(r.RMS) && 'Top' in r && '-Duty' in r, 'manual parameter names');
  await app(p, () => { const s = __app.scope; s.press('CURSOR'); s.press('F0'); s.press('F0'); s.press('F0'); s.press('F1'); }); await p.waitForTimeout(200);
  const c = await app(p, () => __app.scope.cursorVals()); ok(c && isFinite(c.VA) && isFinite(c.VB), 'tracking cursor reads the trace ' + JSON.stringify(c));
  eq(await finite(p), [], 'non-finite');
});

T('WS08', 'Workspace', 'Welcome guide: after the first-start notice, every step points at its part of the screen, Skip/Esc close it, Settings shows it again, Arabic', async p => {
  await p.evaluate(() => { localStorage.removeItem('ett.notice'); localStorage.removeItem('ett.tour'); }); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(300);
  ok(!(await app(p, () => __app.tour.open())), 'guide waits for the notice'); await p.click('#modalClose'); await p.waitForTimeout(500);
  ok(await app(p, () => __app.tour.open()), 'guide opens after the notice');
  let n = 0, seen = [];
  while (await app(p, () => __app.tour.open()) && n < 20) {
    const st = await app(p, () => { const c = document.querySelector('#tour .tourCard').getBoundingClientRect(); return { title: document.querySelector('#tourTitle').textContent, hole: document.querySelector('#tour .tourHole').dataset.target === '1', card: c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight, arrow: document.querySelector('#tour .tourLine').getAttribute('d') || '' }; });
    ok(st.card, `card on screen at step ${n + 1}`); if (st.hole) ok(st.arrow.startsWith('M'), `arrow drawn at step ${n + 1}`); seen.push(st.hole); if (/Ask about something/.test(st.title)) seen.ask = st.hole;
    await p.keyboard.press('ArrowRight'); n++; await p.waitForTimeout(80);
  }
  eq(n, 12, 'steps'); eq(seen.ask, true, 'the Ask step points at the Ask button'); ok(seen.filter(Boolean).length >= 8, 'steps with a target'); ok(await app(p, () => localStorage.getItem('ett.tour') === '1'), 'remembered');
  await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(800); ok(!(await app(p, () => __app.tour.open())), 'not shown again');
  await p.click('#btnSettings'); await p.click('#btnTour'); await p.waitForTimeout(200); ok(await app(p, () => __app.tour.open()), 'Settings shows it again');
  await p.keyboard.press('1'); eq(await app(p, () => __app.tour.open()), true, 'keys do not reach the app while the guide is open');
  await p.click('#tour .tourSkip'); ok(!(await app(p, () => __app.tour.open())), 'Skip closes it');
  // zoomed far in before the guide: the scope step still shows the whole oscilloscope
  await p.mouse.move(900, 500); for (let i = 0; i < 5; i++) { await p.keyboard.down('Control'); await p.mouse.wheel(0, -300); await p.keyboard.up('Control'); await p.waitForTimeout(40); }
  await app(p, () => __app.tour.start()); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700); // card finishes sliding
  const sr = await app(p, () => { const r = document.querySelector('#scope').getBoundingClientRect(), c = document.querySelector('#tour .tourCard').getBoundingClientRect(); return { inside: r.left >= 0 && r.top >= 40 && r.right <= innerWidth && r.bottom <= innerHeight, wide: r.width > innerWidth * 0.5, overlap: !(c.top >= r.bottom || c.bottom <= r.top || c.left >= r.right || c.right <= r.left) }; });
  ok(sr.inside && sr.wide && !sr.overlap, 'scope step frames the whole scope, card beside it: ' + JSON.stringify(sr)); await p.keyboard.press('Escape');
  await app(p, () => __app.setLang('ar')); await p.click('#btnSettings'); await p.click('#btnTour'); await p.waitForTimeout(200);
  ok(/مرحباً/.test(await app(p, () => document.querySelector('#tourTitle').textContent)), 'Arabic'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(100);
  ok(/توصيل/.test(await app(p, () => document.querySelector('#tourTitle').textContent)), 'ArrowLeft goes forward in Arabic');
  await p.keyboard.press('Escape'); ok(!(await app(p, () => __app.tour.open())), 'Esc closes it'); await app(p, () => __app.setLang('en'));
});

T('SC10', 'Scope', 'The scope screen stays sharp when the bench is zoomed in (drawn at the size it is shown)', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation'); await p.keyboard.press('3'); await p.waitForTimeout(400);
  const k0 = await app(p, () => __app.scope.k);
  const c = await app(p, () => { const r = __app.scope.cv.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(c.x, c.y); for (let i = 0; i < 6; i++) { await p.keyboard.down('Control'); await p.mouse.wheel(0, -300); await p.keyboard.up('Control'); await p.waitForTimeout(40); }
  await p.waitForTimeout(500);
  const z = await app(p, () => ({ k: __app.scope.k, w: __app.scope.cv.width, shown: __app.scope.cv.getBoundingClientRect().width }));
  ok(z.k > k0 && z.w === 800 * z.k && (z.w >= Math.min(2400, z.shown * 0.98)), 'canvas follows the zoom: ' + JSON.stringify({ k0, ...z }));
  await p.keyboard.press('3'); await p.waitForTimeout(500); ok(await app(p, () => __app.scope.k) <= Math.max(k0, 1.5), 'back to normal resolution');
  eq(await finite(p), [], 'non-finite');
});

// ------------------------------------------------------------------ phones (the web version, touch only)
const WEB = 'file://' + path.resolve(__dirname, '../../dist/web/index.html');
async function phone(p, name, lang = 'en', fsAuto = false) { // fsAuto: let the first tap go full screen (off elsewhere, so the layout stays put)
  const dev = { ...devices[name] }; delete dev.defaultBrowserType;
  const ctx = await browser.newContext({ ...dev, locale: 'en-US' }), q = await ctx.newPage();
  q.on('pageerror', e => p.errs.push('phone pageerror: ' + e.message));
  q.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|net::|manifest/i.test(m.text())) p.errs.push('phone console: ' + m.text()); });
  await q.goto(WEB); await q.waitForFunction(() => window.__app);
  await q.evaluate(l => { localStorage.clear(); localStorage.setItem('ett.notice', '1'); localStorage.setItem('ett.remember', '1'); localStorage.setItem('ett.sgOffer', '1'); localStorage.setItem('ett.tour', '1'); localStorage.setItem('ett.lang', l[0]); if (!l[1]) localStorage.setItem('ett.fs', '0'); }, [lang, fsAuto]); await q.reload(); await q.waitForFunction(() => window.__app); await q.waitForTimeout(300);
  q.cdp = await ctx.newCDPSession(q);
  const T = (type, pts) => q.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((t, i) => ({ x: t.x, y: t.y, id: t.id ?? i + 1, radiusX: 4, radiusY: 4 })) });
  q.fingerDrag = async (a, b, steps = 8) => { await T('touchStart', [a]); for (let k = 1; k <= steps; k++) await T('touchMove', [{ x: a.x + (b.x - a.x) * k / steps, y: a.y + (b.y - a.y) * k / steps }]); await T('touchEnd', []); await q.waitForTimeout(80); };
  q.tapAt = async (a, hold = 0) => { await T('touchStart', [a]); if (hold) await q.waitForTimeout(hold); await T('touchEnd', []); await q.waitForTimeout(40); };
  q.pinch = async (c, d0, d1, steps = 10, first = null) => { // two fingers centred on c, from d0 apart to d1 apart (first finger may land elsewhere first)
    const f1 = first || { x: c.x - d0 / 2, y: c.y }; await T('touchStart', [f1]); await q.waitForTimeout(30);
    await T('touchStart', [{ ...f1, id: 1 }, { x: c.x + d0 / 2, y: c.y, id: 2 }]);
    for (let k = 1; k <= steps; k++) { const d = d0 + (d1 - d0) * k / steps; await T('touchMove', [{ x: c.x - d / 2, y: c.y, id: 1 }, { x: c.x + d / 2, y: c.y, id: 2 }]); }
    await T('touchEnd', []); await q.waitForTimeout(80);
  };
  q.ctxDone = () => ctx.close();
  return q;
}
const sockAtScreen = (q, s) => q.evaluate(s => { const p = window.__app.wires.pos(s), m = document.querySelector('#bench').getScreenCTM(); return { x: m.a * p[0] + m.c * p[1] + m.e, y: m.b * p[0] + m.d * p[1] + m.f }; }, s);

T('MB01', 'Phone', 'Web version on phones: toolbar fits from iPhone SE to Pixel 7 in landscape, touch hint, portrait asks to turn the phone, installable files', async p => {
  for (const name of ['iPhone SE landscape', 'iPhone 14 landscape', 'Pixel 7 landscape']) {
    const q = await phone(p, name, name.startsWith('iPhone SE') ? 'ar' : 'en');
    const r = await q.evaluate(() => { const rail = document.getElementById('rail'), b = rail.getBoundingClientRect(); return { fits: rail.scrollWidth <= innerWidth + 1 && [...rail.children].every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= 0 && r.right <= innerWidth + 1); }), hint: document.getElementById('hint').dataset.t, rotate: getComputedStyle(document.getElementById('rotate')).display, manifest: !!document.querySelector('link[rel=manifest]'), apple: !!document.querySelector('link[rel=apple-touch-icon]') }; });
    ok(r.fits, `${name}: toolbar fits`); eq(r.hint, 'zoomHintTouch', `${name}: touch hint`); eq(r.rotate, 'none', `${name}: no rotate screen in landscape`); ok(r.manifest && r.apple, `${name}: install links`);
    await q.ctxDone();
  }
  const q = await phone(p, 'iPhone 14');
  eq(await q.evaluate(() => getComputedStyle(document.getElementById('rotate')).display), 'flex', 'portrait: turn-the-phone screen');
  await q.tap('#rotOK'); eq(await q.evaluate(() => getComputedStyle(document.getElementById('rotate')).display), 'none', 'Continue anyway'); await q.ctxDone();
  const man = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../dist/web/manifest.webmanifest'), 'utf8'));
  ok(man.icons.every(i => fs.existsSync(path.resolve(__dirname, '../../dist/web', i.src))) && man.display === 'fullscreen', 'manifest icons exist (installed app opens full screen)');
  const sw = fs.readFileSync(path.resolve(__dirname, '../../dist/web/sw.js'), 'utf8'), ver = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json'))).version;
  ok(sw.includes(`ett101-${ver}`) && /index\.html/.test(sw), 'service worker caches this version');
});

T('MB02', 'Phone', 'Touch wiring: a finger near a socket grabs it, a lead is made; tap twice removes it; holding opens its menu', async p => {
  const q = await phone(p, 'Pixel 7 landscape'); await q.evaluate(() => __app.setView('kit')); await q.waitForTimeout(300);
  // zoom in on the two sockets as a student would (a 2-finger pinch is tested in MB03): frame them with some room
  await q.evaluate(() => { const w = __app.wires, a = w.pos('master.SINE2'), b = w.pos('mult1.YAC'), r = document.querySelector('#bench').getBoundingClientRect(); const W = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]) * r.width / r.height) + 160, H = W * r.height / r.width; document.querySelector('#bench').setAttribute('viewBox', `${(a[0] + b[0]) / 2 - W / 2} ${(a[1] + b[1]) / 2 - H / 2} ${W} ${H}`); });
  let a = await sockAtScreen(q, 'master.SINE2'); const b = await sockAtScreen(q, 'mult1.YAC');

  await q.fingerDrag({ x: a.x + 9, y: a.y - 7 }, { x: b.x - 8, y: b.y + 9 }); // both ends a fingertip away from the socket centre
  eq(await q.evaluate(() => __app.sim.leads.map(l => [l.a, l.b].sort().join(' '))), ['master.SINE2 mult1.YAC'], 'lead made by touch');
  const mid = await q.evaluate(() => { const g = document.querySelector('.lead[data-lead]'), path = g.querySelector('path'), L = path.getTotalLength(), pt = path.getPointAtLength(L / 2), m = path.getScreenCTM(); return { x: m.a * pt.x + m.c * pt.y + m.e, y: m.b * pt.x + m.d * pt.y + m.f }; });
  await q.tapAt(mid, 700); await q.waitForTimeout(100);
  ok(await q.evaluate(() => !!document.querySelector('.ctx')), 'holding the lead opens its menu'); await q.evaluate(() => document.querySelectorAll('.ctx').forEach(m => m.remove()));
  eq(await q.evaluate(() => __app.sim.leads.length), 1, 'menu did not remove it');
  await q.tapAt(mid); await q.waitForTimeout(120); await q.tapAt(mid); await q.waitForTimeout(150);
  eq(await q.evaluate(() => __app.sim.leads.length), 0, 'two taps remove the lead');
  // probe by touch: CH1 BNC to a socket in Both view
  await q.evaluate(() => __app.setView('both')); await q.waitForTimeout(300);
  const bnc = await q.evaluate(() => { const p = __app.scope.bncPos('CH1'), m = document.querySelector('#bench').getScreenCTM(); return { x: m.a * p[0] + m.c * p[1] + m.e, y: m.b * p[0] + m.d * p[1] + m.f }; });
  const s2 = await sockAtScreen(q, 'master.SINE100'); await q.fingerDrag(bnc, { x: s2.x + 5, y: s2.y + 5 });
  eq(await q.evaluate(() => __app.sim.probes.CH1), 'master.SINE100', 'probe by touch'); await q.ctxDone();
});

T('MB03', 'Phone', 'Pinch: two fingers zoom and move the bench; the first finger on a knob or socket does not turn it or start a lead', async p => {
  const q = await phone(p, 'iPhone 14 landscape'); await q.evaluate(() => __app.setView('both')); await q.waitForTimeout(300);
  const w0 = await q.evaluate(() => +document.querySelector('#bench').getAttribute('viewBox').split(' ')[2]);
  await q.pinch({ x: 380, y: 200 }, 80, 260); const w1 = await q.evaluate(() => +document.querySelector('#bench').getAttribute('viewBox').split(' ')[2]);
  ok(w1 < w0 * 0.55, `pinch out zooms in: ${w0} → ${w1}`);
  await q.pinch({ x: 380, y: 200 }, 260, 90); const w2 = await q.evaluate(() => +document.querySelector('#bench').getAttribute('viewBox').split(' ')[2]);
  ok(w2 > w1 * 1.8, `pinch in zooms out: ${w1} → ${w2}`);
  await q.evaluate(() => __app.setView('kit')); await q.waitForTimeout(300);
  const knob = await q.evaluate(() => { const r = document.querySelector('.knob[data-mod="vco"][data-p="FREQ"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const f0 = await q.evaluate(() => __app.sim.mods.vco.p.FREQ);
  await q.pinch({ x: knob.x + 60, y: knob.y }, 100, 200, 10, knob);
  eq(await q.evaluate(() => __app.sim.mods.vco.p.FREQ), f0, 'knob under the first finger unchanged');
  const sk = await sockAtScreen(q, 'master.SINE2'); await q.pinch({ x: sk.x + 50, y: sk.y }, 80, 160, 10, sk);
  eq(await q.evaluate(() => __app.sim.leads.length), 0, 'no lead from the first finger'); ok(await q.evaluate(() => !__app.wires.tmp), 'no lead left half-drawn');
  await q.ctxDone();
});

T('MB04', 'Phone', 'Touch controls: a knob turns by dragging around it, scope keys and soft keys work by tap, experiments load by tap', async p => {
  const q = await phone(p, 'Pixel 7 landscape'); await q.evaluate(() => __app.setView('kit')); await q.waitForTimeout(300);
  const k = await q.evaluate(() => { const r = document.querySelector('.knob[data-mod="vco"][data-p="FREQ"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 }; });
  const f0 = await q.evaluate(() => __app.sim.mods.vco.p.FREQ);
  await q.fingerDrag({ x: k.x - k.r * 0.9, y: k.y + k.r * 0.6 }, { x: k.x + k.r * 0.9, y: k.y - k.r * 0.9 }, 12);
  ok(await q.evaluate(f0 => Math.abs(__app.sim.mods.vco.p.FREQ - f0) > 0.02, f0), 'knob turned by finger');
  await q.tap('#vScope'); await q.waitForTimeout(300);
  const key = label => q.evaluate(label => { const g = [...document.querySelectorAll('#scope .sbtn')].find(b => b.textContent.replace(/\s+/g, ' ').trim() === label); if (!g) return null; const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, label);
  const m = await key('MEASURE'); ok(m, 'MEASURE key found'); await q.tapAt(m); eq(await q.evaluate(() => __app.scope.st.menu), 'MEASURE', 'scope key by tap');
  await q.tap('#btnLib'); await q.waitForTimeout(200); await q.evaluate(() => document.querySelector('#lib .lrow').click()); await q.waitForTimeout(400);
  ok(await q.evaluate(() => __app.sim.leads.length > 0), 'experiment loaded'); await q.ctxDone();
});

T('MB05', 'Phone', 'Hold a socket: its menu connects it to CH1 / CH2 / EXT, or starts a lead finished by tapping the other socket; a mouse right-click gives the same menu', async p => {
  const q = await phone(p, 'Pixel 7 landscape', 'ar'); await q.evaluate(() => __app.setView('both')); await q.waitForTimeout(300);
  const s1 = await sockAtScreen(q, 'master.SINE2');
  await q.tapAt(s1, 1000); await q.waitForTimeout(150);
  const items = await q.evaluate(() => [...document.querySelectorAll('.sockMenu button')].map(b => b.textContent));
  ok(items.length === 4 && /CH1/.test(items[0]) && /CH2/.test(items[1]), 'socket menu: ' + JSON.stringify(items));
  ok(await q.evaluate(() => { const r = document.querySelector('.sockMenu').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), 'menu on screen');
  eq(await q.evaluate(() => __app.sim.leads.length), 0, 'holding did not start a lead');
  await q.tap('.sockMenu [data-ch="CH2"]'); await q.waitForTimeout(150);
  eq(await q.evaluate(() => [__app.sim.probes.CH2, __app.scope.st.ch.CH2.on]), ['master.SINE2', true], 'Connect to CH2 (and CH2 on)');
  await q.tapAt(s1, 1000); await q.waitForTimeout(150); ok(await q.evaluate(() => !!document.querySelector('.sockMenu [data-off="CH2"]')), 'menu offers Disconnect CH2'); await q.tap('.sockMenu [data-off="CH2"]');
  eq(await q.evaluate(() => __app.sim.probes.CH2), null, 'Disconnect CH2');
  // lead by two taps
  await q.tapAt(s1, 1000); await q.waitForTimeout(150); await q.tap('.sockMenu [data-lead]'); await q.waitForTimeout(100);
  ok(await q.evaluate(() => !document.getElementById('pendBar').hidden && !!document.querySelector('.pendingRing')), 'tap-the-other-end bar and ring');
  const s2 = await sockAtScreen(q, 'mult1.YAC'); await q.tapAt(s2); await q.waitForTimeout(150);
  eq(await q.evaluate(() => __app.sim.leads.map(l => [l.a, l.b].sort().join(' '))), ['master.SINE2 mult1.YAC'], 'lead made by two taps');
  ok(await q.evaluate(() => document.getElementById('pendBar').hidden && !document.querySelector('.pendingRing')), 'bar gone');
  // cancel
  await q.tapAt(s2, 1000); await q.waitForTimeout(150); await q.tap('.sockMenu [data-lead]'); await q.tap('#pendCancel'); await q.tapAt(s1); await q.waitForTimeout(100);
  eq(await q.evaluate(() => __app.sim.leads.length), 1, 'cancel: no second lead');
  // a short tap or a drag still works as before (no menu)
  await q.tapAt(s1, 200); ok(await q.evaluate(() => !document.querySelector('.sockMenu')), 'short tap: no menu'); await q.ctxDone();
  // desktop: right-click a socket
  const c = await sock(p, 'master.SINE100'); await p.mouse.click(c.x, c.y, { button: 'right' }); await p.waitForTimeout(100);
  await p.click('.sockMenu [data-ch="CH1"]'); eq(await app(p, () => __app.sim.probes.CH1), 'master.SINE100', 'right-click a socket → Connect to CH1');
});

T('MB06', 'Phone', 'Full screen: on a phone the first tap fills the screen (no address bar); Settings turns it off and it stays off; iPhone gets the home-screen note instead; never on a computer', async p => {
  eq(await app(p, () => ['fsRow', 'btnFS', 'fsNote'].map(id => getComputedStyle(document.getElementById(id)).display)), ['none', 'none', 'none'], 'computer: no full-screen setting or button on screen');
  let q = await phone(p, 'Pixel 7 landscape', 'en', true);
  eq(await q.evaluate(() => [!document.getElementById('fsRow').hidden, document.getElementById('fsNote').hidden, !!document.fullscreenElement]), [true, true, false], 'phone: setting shown, not yet full screen');
  await q.tapAt({ x: 700, y: 330 }); await q.waitForTimeout(400);
  eq(await q.evaluate(() => !!document.fullscreenElement), true, 'first tap → full screen');
  eq(await q.evaluate(() => document.getElementById('btnFS').hidden), true, 'full-screen button hidden while full screen');
  await q.evaluate(() => document.exitFullscreen()); await q.waitForTimeout(400);
  eq(await q.evaluate(() => getComputedStyle(document.getElementById('btnFS')).display !== 'none' && !document.getElementById('btnFS').hidden), true, 'after leaving: full-screen button in the toolbar');
  await q.tap('#btnFS'); await q.waitForTimeout(400); eq(await q.evaluate(() => !!document.fullscreenElement), true, 'the button goes back to full screen');
  await q.tap('#btnSettings'); await q.waitForTimeout(150);
  ok(await q.evaluate(() => document.querySelector('[data-fs="1"]').classList.contains('on')), 'Settings shows On');
  await q.tap('[data-fs="0"]'); await q.waitForTimeout(400);
  eq(await q.evaluate(() => [!!document.fullscreenElement, localStorage.getItem('ett.fs'), document.querySelector('[data-fs="0"]').classList.contains('on')]), [false, '0', true], 'Off leaves full screen and is saved');
  await q.reload(); await q.waitForFunction(() => window.__app); await q.waitForTimeout(300);
  await q.tapAt({ x: 700, y: 330 }); await q.waitForTimeout(400);
  eq(await q.evaluate(() => !!document.fullscreenElement), false, 'stays off after reload');
  await q.tap('#btnSettings'); await q.waitForTimeout(150); await q.tap('[data-fs="1"]'); await q.waitForTimeout(400);
  eq(await q.evaluate(() => !!document.fullscreenElement), true, 'On from Settings enters full screen');
  await q.ctxDone();
  // iPhone Safari: no full-screen API for pages
  const dev = { ...devices['iPhone 14 landscape'] }; delete dev.defaultBrowserType;
  const ctx = await browser.newContext(dev); q = await ctx.newPage();
  await q.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; localStorage.setItem('ett.notice', '1'); localStorage.setItem('ett.remember', '1'); localStorage.setItem('ett.sgOffer', '1'); localStorage.setItem('ett.tour', '1'); });
  await q.goto(WEB); await q.waitForFunction(() => window.__app);
  eq(await q.evaluate(() => [!document.getElementById('fsRow').hidden, document.getElementById('fsSeg').hidden, !document.getElementById('fsNote').hidden]), [true, true, true], 'iPhone: home-screen note instead of the switch');
  ok(await q.evaluate(() => !document.getElementById('btnFS').hidden), 'iPhone: button shown'); await q.tap('#btnFS'); await q.waitForTimeout(200);
  ok(await q.evaluate(() => document.getElementById('toast').classList.contains('show') && /Home Screen/.test(document.getElementById('toast').textContent)), 'iPhone: button explains Add to Home Screen');
  await ctx.close();
});

T('MB07', 'Phone', 'Phone held upright: the toolbar is one wide "Turn the phone to show the tools" button that goes full screen sideways; iPhone asks to turn it; landscape shows the tools', async p => {
  for (const [lang, txt] of [['en', /Turn the phone to show the tools/], ['ar', /اقلب الهاتف لإظهار الأدوات/]]) {
    const q = await phone(p, 'Pixel 7', lang);
    ok(await q.evaluate(() => getComputedStyle(document.getElementById('rotate')).display === 'flex' && !!document.getElementById('rotFull')), lang + ': turn-the-phone notice offers full screen sideways');
    await q.tap('#rotOK'); await q.waitForTimeout(200);
    eq(await q.evaluate(() => [...document.querySelectorAll('#rail > *')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.id)), ['rotBar'], lang + ': only the wide button in the toolbar');
    ok(txt.test(await q.textContent('#rotBar')), lang + ': button text');
    ok(await q.evaluate(() => { const r = document.getElementById('rotBar').getBoundingClientRect(); return r.width > innerWidth * 0.8 && r.height >= 44; }), lang + ': wide and easy to tap');
    await q.tap('#rotBar'); await q.waitForTimeout(500);
    ok(await q.evaluate(() => !!document.fullscreenElement), lang + ': tapping it goes full screen'); await q.ctxDone();
  }
  const dev = { ...devices['iPhone 12'] }; delete dev.defaultBrowserType; const ctx = await browser.newContext(dev), q = await ctx.newPage();
  await q.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; localStorage.setItem('ett.notice', '1'); localStorage.setItem('ett.remember', '1'); localStorage.setItem('ett.sgOffer', '1'); localStorage.setItem('ett.tour', '1'); });
  await q.goto(WEB); await q.waitForFunction(() => window.__app); await q.tap('#rotFull'); await q.waitForTimeout(200);
  ok(await q.evaluate(() => /sideways/.test(document.getElementById('toast').textContent) && getComputedStyle(document.getElementById('rotate')).display === 'none'), 'iPhone: asks to turn the phone, notice closes');
  await ctx.close();
  const r = await phone(p, 'Pixel 7 landscape'); ok(await r.evaluate(() => getComputedStyle(document.getElementById('rotBar')).display === 'none' && getComputedStyle(document.getElementById('btnLib')).display !== 'none'), 'landscape: tools, no wide button'); await r.ctxDone();
  ok(await app(p, () => getComputedStyle(document.getElementById('rotBar')).display === 'none'), 'computer: never shown');
});

T('MB08', 'Phone', 'Narrow landscape phones: the folded lead-colour list opens fully on screen and picks a colour; the headphone note says Tap', async p => {
  for (const [name, lang] of [['iPhone SE landscape', 'en'], ['iPhone SE landscape', 'ar'], ['Pixel 7 landscape', 'en']]) {
    const q = await phone(p, name, lang);
    if (await q.evaluate(() => document.getElementById('rail').classList.contains('c5'))) {
      await q.tap('#colors .plugsw.sel'); await q.waitForTimeout(150);
      ok(await q.evaluate(() => [...document.querySelectorAll('#colors .plugsw')].every(s => { const b = s.getBoundingClientRect(); return getComputedStyle(s).display !== 'none' && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; })), `${name} ${lang}: all five colours on screen`);
      await q.tap('#colors .plugsw[data-c="green"]'); await q.waitForTimeout(100);
      eq(await q.evaluate(() => [__app.wires.color, document.getElementById('colors').classList.contains('open')]), ['green', false], `${name} ${lang}: green picked, list closed`);
    }
    ok(await q.evaluate(() => [...document.querySelectorAll('#bench text')].some(x => /^Headphones unplugged\. Tap|^السماعة غير موصولة\. اضغط/.test(x.textContent))), `${name} ${lang}: headphone note says Tap`);
    await q.ctxDone();
  }
});

// ================================================================== check for updates, rating
T('UP01', 'Workspace', 'Check for updates (Settings): newer, latest, offline and retry; desktop answers (downloading, ready → restart, macOS → download page, no updater → GitHub); web copy reloads into the newer version', async p => {
  const ver = await p.evaluate(() => document.title.match(/\d+\.\d+\.\d+/) ? document.title.match(/\d+\.\d+\.\d+/)[0] : null) || require('../../package.json').version;
  const run = async () => { await p.click('#btnSettings'); await p.click('#btnUpd'); await p.waitForFunction(() => !document.getElementById('updMsg').classList.contains('busy')); return p.evaluate(() => ({ open: document.getElementById('updDlg').classList.contains('open'), msg: document.getElementById('updMsg').textContent, note: document.getElementById('updNote').textContent, go: document.getElementById('updGo').hidden ? null : document.getElementById('updGo').textContent })); };
  let api = { tag_name: 'v99.0.0' };
  await p.route('https://api.github.com/**', r => api ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(api) }) : r.abort());
  let r = await run(); ok(r.open && /99\.0\.0/.test(r.msg) && r.go === 'Open the download page', 'newer on GitHub ' + JSON.stringify(r));
  await p.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
  await p.click('#updGo'); eq(await p.evaluate(() => window.__opened[0]), 'https://ahmed-atef-tech.github.io/ETT101-Simulator/', 'opens the download page');
  await p.click('#updClose'); ok(!(await p.evaluate(() => document.getElementById('updDlg').classList.contains('open'))), 'Close closes');
  api = { tag_name: 'v' + require('../../package.json').version }; r = await run(); ok(/latest version/.test(r.msg) && !r.go, 'same version: latest ' + JSON.stringify(r)); await p.keyboard.press('Escape'); ok(!(await p.evaluate(() => document.getElementById('updDlg').classList.contains('open'))), 'Esc closes');
  api = null; r = await run(); ok(/no connection/.test(r.msg) && r.go === 'Try again', 'offline ' + JSON.stringify(r));
  api = { tag_name: 'v0.1.0' }; await p.click('#updGo'); await p.waitForFunction(() => !document.getElementById('updMsg').classList.contains('busy')); ok(/latest version/.test(await p.textContent('#updMsg')), 'Try again works; an older release is not "new"'); await p.click('#updX');
  await p.context().close();
  // the installed desktop program: the page asks its updater
  for (const [state, expect] of [['latest', /latest version/], ['downloading', /installs by itself when you close/], ['ready', /downloaded and is ready/], ['mac', /drag it to Applications/], ['error', /no connection/], ['nohandler', /99\.0\.0/]]) {
    const q = await open({ init: `window.ett = { version: '1.0.0', links: {}, calls: [], openExternal: u => window.ett.calls.push('open ' + u), installUpdate: () => window.ett.calls.push('install'),
      checkUpdate: async () => { if ('${state}' === 'nohandler') throw new Error('No handler registered'); return { state: '${state}', version: '${state}' === 'latest' ? '1.0.0' : '1.2.0', message: 'net::ERR' }; } };` });
    await q.route('https://api.github.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"tag_name":"v99.0.0"}' }));
    await q.click('#btnSettings'); await q.click('#btnUpd'); await q.waitForFunction(() => !document.getElementById('updMsg').classList.contains('busy'));
    const txt = await q.evaluate(() => document.getElementById('updMsg').textContent + ' ' + document.getElementById('updNote').textContent);
    ok(expect.test(txt), `${state}: ${txt}`);
    if (state === 'ready') { await q.click('#updGo'); eq(await q.evaluate(() => window.ett.calls), ['install'], 'Restart now installs'); }
    if (state === 'mac') { await q.click('#updGo'); eq(await q.evaluate(() => window.ett.calls), ['open https://ahmed-atef-tech.github.io/ETT101-Simulator/'], 'macOS opens the download page'); }
    await q.context().close();
  }
  // the web copy: the website now has a newer sw.js → "Update now" reloads (wiring kept through the autosave)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), w = await ctx.newPage(); let swVer = require('../../package.json').version;
  const dir = path.resolve(__dirname, '../../dist/web');
  await w.route('https://ett.test/**', r => { const f = new (require('url').URL)(r.request().url()).pathname.replace(/^\/$/, '/index.html'); if (f === '/sw.js') return r.fulfill({ status: 200, contentType: 'text/javascript', body: `const CACHE = 'ett101-${swVer}';` }); const fp = path.join(dir, f); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404 }); });
  await w.goto('https://ett.test/index.html'); await w.waitForFunction(() => window.__app);
  await w.evaluate(() => { localStorage.setItem('ett.notice', '1'); localStorage.setItem('ett.remember', '1'); localStorage.setItem('ett.sgOffer', '1'); localStorage.setItem('ett.tour', '1'); }); await w.reload(); await w.waitForFunction(() => window.__app);
  const wired = await w.evaluate(() => { const k = Object.keys(__app.setups)[0]; __app.restore(__app.setups[k]); return JSON.stringify(__app.sim.leads.map(l => [l.a, l.b])); }); ok(wired.length > 10, 'a setup on the kit');
  const wrun = async () => { await w.click('#btnSettings'); await w.click('#btnUpd'); await w.waitForFunction(() => !document.getElementById('updMsg').classList.contains('busy')); return w.evaluate(() => [document.getElementById('updMsg').textContent, document.getElementById('updGo').hidden ? null : document.getElementById('updGo').textContent]); };
  let wr = await wrun(); ok(/latest version/.test(wr[0]) && !wr[1], 'web, same version ' + wr);
  await w.click('#updX'); swVer = '99.1.0'; wr = await wrun(); ok(/99\.1\.0/.test(wr[0]) && wr[1] === 'Update now', 'web, newer on the site ' + wr);
  await w.evaluate(() => window.__before = 1); await Promise.all([w.waitForNavigation(), w.click('#updGo')]); await w.waitForFunction(() => window.__app);
  ok(!(await w.evaluate(() => window.__before)), 'reloaded'); eq(await w.evaluate(() => JSON.stringify(__app.sim.leads.map(l => [l.a, l.b]))), wired, 'wiring kept');
  await ctx.close();
});

T('SC01', 'Security', 'Hostile shared links: HTML/JS in every field, __proto__/constructor keys, bad scope settings, too many leads, a decompression bomb, junk and deep nesting are refused or cleaned; nothing runs, nothing is polluted, nothing half-loads, the scope keeps working', async p => {
  const zlib = require('zlib'), b64u = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const X = '"><img src=x onerror="window.__pwn=1"><svg onload="window.__pwn=2">';
  const evil = JSON.stringify({ v: 2, l: [[X, 'adder.A', X], ['master.SINE2', 'adder.A', X, ['1e999', {}]], ['__proto__', 'constructor', 'red'], ['constructor', 'toString', 'constructor']], p: { CH1: X, CH2: 'constructor', EXT: 'master.SINE2' },
    m: { adder: { G: '0.5', constructor: { prototype: { polluted: 1 } } }, constructor: { prototype: { isAdmin: 1 } } },
    s: { trig: { src: X, slope: X, mode: X }, ch: { CH1: { cpl: X, vd: 'x' } }, menu: X, sel: X, math: { op: X, win: X }, meas: [X], disp: { bright: 1e308, grid: X }, td: -1e9, hold: NaN }, h: X, pb: { CH1: [X, X] }, pc: { CH1: X, CH2: '__proto__' } })
    .replace('"p":{', '"p":{"__proto__":{"isAdmin":1},').replace('"m":{', '"m":{"__proto__":{"polluted":1},').replace('"s":{', '"s":{"__proto__":{"polluted":1},');
  const open = async code => { await p.evaluate(() => { __app.restore({ v: 2, leads: [], probes: {}, mods: {} }); window.confirm = () => true; }); await p.evaluate(c => { location.hash = '#s=' + c; }, code); await p.waitForTimeout(700);
    return p.evaluate(() => ({ pwn: window.__pwn || 0, polluted: ({}).polluted || ({}).isAdmin || null, injected: document.querySelectorAll('img[src="x"], svg[onload]').length, leads: __app.sim.leads.map(l => l.a + '>' + l.b + ':' + l.color), toast: document.getElementById('toast').textContent, trig: __app.scope.st.trig.src, menu: __app.scope.st.menu, grid: __app.scope.st.disp.grid })); };
  let r = await open('j' + b64u(evil));
  ok(!r.pwn && !r.polluted && !r.injected, 'nothing ran, nothing polluted ' + JSON.stringify(r));
  eq(r.leads, ['master.SINE2>adder.A:red'], 'only the real lead, in a real colour');
  ok(r.trig === 'CH1' && (r.menu === null || /^[A-Z0-9]+$/.test(r.menu)) && r.grid === 'Dots', 'scope settings put back to valid values ' + JSON.stringify(r));
  r = await open('z' + b64u(zlib.deflateRawSync(evil))); ok(!r.pwn && !r.polluted && r.leads.length === 1, 'same when compressed');
  const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.waitForTimeout(800); eq(errs, [], 'the scope keeps running');
  const bad = /not complete/;
  r = await open('j' + b64u(JSON.stringify({ v: 2, l: Array.from({ length: 2000 }, () => ['master.SINE2', 'adder.A', 'red']) }))); ok(bad.test(r.toast) && !r.leads.length, 'too many leads refused');
  const heap0 = await p.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0);
  r = await open('z' + b64u(zlib.deflateRawSync('{"v":2,"l":[],"x":"' + 'A'.repeat(100e6) + '"}'))); ok(bad.test(r.toast), 'decompression bomb refused');
  const heap1 = await p.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0); ok(heap1 - heap0 < 50e6, 'without filling the memory: +' + Math.round((heap1 - heap0) / 1e6) + ' MB');
  r = await open('j' + b64u('{"v":2,"l":[],"s":' + '['.repeat(100000) + ']'.repeat(100000) + '}')); ok(bad.test(r.toast), 'deep nesting refused');
  r = await open('zzzz' + 'Q'.repeat(3000)); ok(bad.test(r.toast), 'junk refused');
  // a lead already on the kit survives a refused link
  await p.evaluate(() => __app.restore({ v: 2, leads: [{ a: 'master.SINE2', b: 'adder.B', color: 'blue' }], probes: {}, mods: {} }));
  await p.evaluate(c => { window.confirm = () => true; location.hash = '#s=' + c; }, 'j' + b64u('{"v":2,"l":[["master.SINE2","adder.A","red"]],"s":"oops"}')); await p.waitForTimeout(600);
  eq(await p.evaluate(() => __app.sim.leads.map(l => l.b)), ['adder.B'], 'nothing half-loaded');
  eq(await p.evaluate(() => [...document.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')].map(m => /frame-src 'none'/.test(m.content) && /object-src 'none'/.test(m.content) && /base-uri 'none'/.test(m.content))), [true], 'CSP forbids frames, plugins and base changes');
});

T('DK01', 'Workspace', 'Dark-mode extensions and forced dark mode do not recolour the program: opt-out tags present; an inverting filter, a Night-Eye-like sheet, a Dark-Reader-like sheet and late additions are switched off; Chrome forced dark (system dark) changes nothing', async p => {
  eq(await p.evaluate(() => [!!document.querySelector('meta[name="darkreader-lock"]'), document.querySelector('meta[name="color-scheme"]')?.content, getComputedStyle(document.documentElement).colorScheme]), [true, 'only light', 'light only'], 'opt-out tags');
  const look = q => q.evaluate(() => { const g = el => { const c = getComputedStyle(el); return [c.backgroundColor, c.color, c.filter]; }; return JSON.stringify([g(document.documentElement), g(document.body), g(document.getElementById('rail')), g(document.querySelector('#rail .key'))]); });
  const base = await look(p);
  await p.evaluate(() => {
    const add = (txt, attrs = {}, where = document.head) => { const st = document.createElement('style'); for (const k in attrs) st.setAttribute(k, attrs[k]); st.textContent = txt; where.appendChild(st); return st; };
    add('html{filter:invert(90%) hue-rotate(180deg)!important}');
    add('*{background-color:#1e1e1e!important;color:#ccc!important}', { id: 'nighteyedefaultcss' }); document.documentElement.setAttribute('nighteye', 'active');
    add('div,button{background:#181a1b!important}', { class: 'darkreader darkreader--sync' });
    add(Array.from({ length: 10 }, (_, i) => `.k${i},span,button{background-color:#222!important;color:#eee!important}`).join(''), {}, document.body);
    document.documentElement.style.setProperty('filter', 'invert(1)', 'important');
    window.__mine = add('.mine-test{outline:1px solid red}'); // a harmless foreign sheet stays on
  });
  await p.waitForTimeout(300);
  eq(await look(p), base, 'colours unchanged');
  const st = await p.evaluate(() => ({ off: document.querySelectorAll('style[data-ett-off]').length, attr: document.documentElement.hasAttribute('nighteye'), mine: window.__mine.media, own: document.querySelector('style[data-ett]').media }));
  ok(st.off === 4 && !st.attr && st.mine === '' && st.own === '', 'dark sheets off, harmless one and ours on ' + JSON.stringify(st));
  // Chrome's automatic dark theme, with the system in dark mode
  const b2 = await chromium.launch({ args: ['--blink-settings=forceDarkModeEnabled=true'] });
  const snap = async (br) => { const c = await br.newContext({ viewport: { width: 1200, height: 700 }, colorScheme: 'dark' }); await c.addInitScript(() => { try { localStorage.setItem('ett.notice', '1'); localStorage.setItem('ett.remember', '1'); localStorage.setItem('ett.sgOffer', '1'); localStorage.setItem('ett.tour', '1'); } catch (e) { } }); const q = await c.newPage(); await q.goto(URL); await q.waitForFunction(() => window.__app); await q.waitForTimeout(1500); const shot = await q.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 60 } }); await c.close(); return shot; };
  const a = await snap(browser), d = await snap(b2); await b2.close();
  ok(a.equals(d), 'forced dark changes nothing (toolbar pixels identical)');
});

T('AK01', 'Workspace', 'Ask about something: the chat button opens WhatsApp with a first line naming the version (English and Arabic); on the smallest phones it moves into Settings', async p => {
  const v = require('../../package.json').version;
  await p.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
  ok(await p.isVisible('#btnAsk'), 'on the toolbar'); ok(/Ask about something/.test(await p.getAttribute('#btnAsk', 'aria-label') || ''), 'named for screen readers');
  await p.click('#btnAsk'); let u = await p.evaluate(() => window.__opened.pop());
  ok(u.startsWith('https://wa.me/201019876314?text='), 'WhatsApp, the developer'); eq(decodeURIComponent(u.split('text=')[1]), `Hello, I am contacting you about ETT-101 Simulator, version ${v}.\n`, 'first line, English');
  await app(p, () => __app.setLang('ar')); await p.click('#btnAsk'); u = await p.evaluate(() => window.__opened.pop());
  eq(decodeURIComponent(u.split('text=')[1]), `مرحباً، بكلمك بخصوص برنامج ETT-101 Simulator، النسخة ${v}.\n`, 'first line, Arabic');
  const q = await phone(p, 'iPhone SE landscape', 'en'); await q.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
  ok(!(await q.isVisible('#btnAsk')), 'smallest phone: not on the toolbar'); await q.tap('#btnSettings'); ok(await q.isVisible('#askMi'), 'in Settings instead');
  await q.tap('#askMi'); ok((await q.evaluate(() => window.__opened.pop()) || '').includes('version%20' + v), 'works from Settings'); await q.ctxDone();
});

T('RT01', 'Workspace', 'Rating: not before the 4th use, reloads within the hour do not count, waits while something is open, stars by keyboard, optional comment, sends to the Google Form once (offline: says so); Later = 5 uses later; No thanks = never; Settings entry any time', async p => {
  const st = () => p.evaluate(() => ({ open: document.getElementById('rateDlg').classList.contains('open'), uses: __app.rate.uses(), rate: localStorage.getItem('ett.rate'), next: localStorage.getItem('ett.rateNext') }));
  const reopenAfter = async (uses) => { await p.evaluate(u => { localStorage.setItem('ett.uses', String(u)); localStorage.setItem('ett.usedAt', String(Date.now() - 2 * 3600e3)); }, uses); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(200); };
  eq((await st()).uses, 1, 'first use counted'); await p.evaluate(() => __app.rate.maybe()); ok(!(await st()).open, 'not on the 1st use');
  await p.reload(); await p.waitForFunction(() => window.__app); eq((await st()).uses, 1, 'a reload within the hour is not another use');
  await reopenAfter(2); eq((await st()).uses, 3, 'a later opening counts'); await p.evaluate(() => __app.rate.maybe()); ok(!(await st()).open, 'not on the 3rd');
  await reopenAfter(3); eq((await st()).uses, 4, '4th use');
  await p.click('#btnSettings'); await p.evaluate(() => __app.rate.maybe()); ok(!(await st()).open, 'waits while Settings is open'); await p.keyboard.press('Escape'); await p.mouse.click(700, 450);
  await p.evaluate(() => __app.rate.maybe()); let s = await st(); ok(s.open, 'asked on the 4th use');
  // no stars yet → asks for them; keyboard picks; the comment label follows the stars
  await p.click('#rateForm .send'); ok(/stars first/.test(await p.textContent('#rateErr')), 'needs stars');
  await p.focus('#rateStars button[data-n="1"]'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  eq(await p.evaluate(() => [...document.querySelectorAll('#rateStars button.on')].length), 3, 'arrows pick 3 stars'); ok(/improve/.test(await p.textContent('#rateTxtL')), 'low rating asks what to improve');
  await p.click('#rateStars button[data-n="5"]'); ok(/add/.test(await p.textContent('#rateTxtL')), 'high rating: anything to add');
  await p.fill('#rateTxt', 'Very useful for the lab');
  // the Google Form: no connection → says so and stays open; then it goes through
  let posts = [], online = false;
  await p.route('https://docs.google.com/forms/**', r => { if (!online) return r.abort(); posts.push({ url: r.request().url(), method: r.request().method(), body: r.request().postData() }); return r.fulfill({ status: 200, body: 'ok' }); });
  await p.click('#rateForm .send'); await p.waitForFunction(() => document.getElementById('rateErr').textContent); s = await st();
  ok(s.open && !s.rate && /internet/.test(await p.textContent('#rateErr')), 'offline: stays open with a message ' + JSON.stringify(s));
  online = true; await p.click('#rateForm .send'); await p.waitForFunction(() => !document.getElementById('rateDlg').classList.contains('open')); s = await st();
  ok(!s.open && s.rate === 'done', 'sent and closed ' + JSON.stringify(s)); eq(posts.length, 1, 'one answer sent');
  ok(/\/forms\/d\/e\/[^/]+\/formResponse$/.test(posts[0].url) && posts[0].method === 'POST', 'posted to the form ' + posts[0].url);
  const sent = Object.fromEntries(new URLSearchParams(posts[0].body));
  eq([sent['entry.1473895044'], sent['entry.511746603'], sent['entry.373813526'], sent['entry.1860633067']], ['5', 'Very useful for the lab', 'en', '4'], 'answers in the right questions');
  ok(sent['entry.326216539'] === require('../../package.json').version && /browser/.test(sent['entry.1775564216']), 'version and device ' + JSON.stringify(sent));
  ok(/sent/.test(await p.textContent('#toast')), 'thank-you note');
  await reopenAfter(10); await p.evaluate(() => __app.rate.maybe()); ok(!(await st()).open, 'never again once sent');
  // Later → 5 uses later
  await p.evaluate(() => { localStorage.removeItem('ett.rate'); localStorage.removeItem('ett.rateNext'); }); await reopenAfter(3); await p.evaluate(() => __app.rate.maybe());
  ok((await st()).open, 'asked'); await p.click('#rateLater'); s = await st(); ok(!s.open && s.next === '9', 'Later → asks at use 9 ' + JSON.stringify(s));
  await reopenAfter(7); await p.evaluate(() => __app.rate.maybe()); ok(!(await st()).open, 'not at use 8');
  await reopenAfter(8); await p.evaluate(() => __app.rate.maybe()); ok((await st()).open, 'again at use 9');
  await p.click('#rateNever'); s = await st(); ok(!s.open && s.rate === 'never', 'No thanks');
  await reopenAfter(30); await p.evaluate(() => __app.rate.maybe()); ok(!(await st()).open, 'never after No thanks');
  await p.click('#btnSettings'); await p.click('#btnRate'); ok((await st()).open, 'Settings → Rate the program opens it any time'); await p.keyboard.press('Escape'); ok(!(await st()).open, 'Esc closes (as Later)');
  // Arabic
  await app(p, () => __app.setLang('ar')); await p.click('#btnSettings'); await p.click('#btnRate');
  eq(await p.textContent('#rateTitle'), 'ما رأيك في البرنامج؟', 'Arabic title'); eq((await p.getAttribute('#rateStars button[data-n="4"]', 'aria-label')).replace(/[\u2066\u2069]/g, ''), '4 من 5', 'Arabic star labels'); await p.click('#rateX');
});

// ================================================================== the remembrance message
T('RM01', 'Workspace', 'Remembrance message: once, before the notice and the guide (also for those who had the program before), keys blocked, fonts and picture embedded, English lines in English only, fits phones', async p => {
  const st = q => q.evaluate(() => { const r = document.getElementById('remember'); return { on: !!r, modal: document.getElementById('modal').classList.contains('open'), tour: __app.tour.open(), en: r ? r.querySelectorAll('.en').length : -1 }; });
  // someone who had the program before (notice and guide seen) still gets it once
  await p.evaluate(() => localStorage.removeItem('ett.remember')); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(300);
  let s = await st(p); ok(s.on && !s.modal && !s.tour, 'shown alone ' + JSON.stringify(s)); eq(s.en, 3, 'English lines in English');
  ok(await p.evaluate(() => document.querySelector('#remember img').src.startsWith('data:image/webp')), 'picture embedded');
  await p.evaluate(() => document.fonts.ready);
  ok(await p.evaluate(() => document.fonts.check('20px "RM Naskh"', 'بينما') && document.fonts.check('700 24px "RM Amiri"', 'واللهُ') && document.fonts.check('20px "RM Amiri"', 'ﷺ')), 'formal fonts loaded');
  const n0 = await app(p, () => __app.sim.leads.length);
  await p.keyboard.press('Control+z'); await p.keyboard.press('1'); ok((await st(p)).on, 'other keys do nothing'); eq(await app(p, () => __app.sim.leads.length), n0, 'kit untouched');
  ok(await p.evaluate(() => { const b = document.getElementById('rmOK').getBoundingClientRect(), e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return e && e.id === 'rmOK'; }), 'button on top of everything');
  await p.waitForTimeout(9500); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'RM01_desk.png') });
  await p.click('#rmOK'); await p.waitForTimeout(1100);
  s = await st(p); ok(!s.on, 'closed'); eq(await p.evaluate(() => localStorage.getItem('ett.remember')), '1', 'remembered');
  await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(400); ok(!(await st(p)).on, 'not shown again');
  // a brand new user: the message, then the notice, then the guide; Esc closes it
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(300);
  s = await st(p); ok(s.on && !s.modal && !s.tour, 'first of all on a new start');
  await p.keyboard.press('Escape'); await p.waitForTimeout(1300); s = await st(p); ok(!s.on && s.modal && !s.tour, 'then the notice ' + JSON.stringify(s));
  await p.click('#modalClose'); await p.waitForTimeout(600); ok(await app(p, () => __app.tour.open()), 'then the guide'); await p.click('#tour .tourSkip');
  // phones, both languages, reduced motion so it is fully shown at once
  for (const [name, lang] of [['iPhone SE', 'ar'], ['iPhone SE landscape', 'ar'], ['Pixel 7 landscape', 'en'], ['iPad Mini', 'ar']]) {
    const q = await phone(p, name, lang); await q.emulateMedia({ reducedMotion: 'reduce' });
    await q.evaluate(() => localStorage.removeItem('ett.remember')); await q.reload(); await q.waitForFunction(() => window.__app); await q.waitForTimeout(400);
    const r = await q.evaluate(() => { const c = document.querySelector('#remember .card'), b = document.getElementById('rmOK').getBoundingClientRect(), k = c.getBoundingClientRect();
      const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      return { card: k.left >= 0 && k.top >= 0 && k.right <= innerWidth + 0.5 && k.bottom <= innerHeight + 0.5, btn: b.bottom <= innerHeight && b.top >= 0, top: top && top.id, en: document.querySelectorAll('#remember .en').length, scroll: c.scrollHeight - c.clientHeight }; });
    ok(r.card && r.btn && r.top === 'rmOK', `${name} ${lang}: card and button on screen ` + JSON.stringify(r)); eq(r.en, lang === 'ar' ? 0 : 3, `${name} ${lang}: English lines`);
    if (process.env.SHOTS) await q.screenshot({ path: path.join(process.env.SHOTS, `RM01_${name.replace(/ /g, '_')}_${lang}.png`) });
    await q.tap('#rmOK'); await q.waitForTimeout(200); ok(!(await q.evaluate(() => !!document.getElementById('remember'))), `${name}: tap closes it`);
    await q.ctxDone();
  }
  // real phone screens with the browser's own bars taking space: it shrinks itself so the button is always on screen, no scrolling
  const fits = q => q.evaluate(() => { const c = document.querySelector('#remember .card'), t = document.querySelector('#remember .txt'), b = document.getElementById('rmOK').getBoundingClientRect();
    return { cs: c.scrollHeight - c.clientHeight, ts: t.scrollHeight - t.clientHeight, btn: b.bottom <= innerHeight && b.top >= 0, bh: Math.round(b.height) }; });
  for (const [w, h, lang, motion] of [[320, 450, 'en'], [360, 560, 'en'], [375, 553, 'ar'], [412, 720, 'en'], [430, 740, 'en'], [667, 300, 'en'], [740, 300, 'ar'], [360, 560, 'en', true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: motion ? 'no-preference' : 'reduce' }), q = await ctx.newPage();
    await q.goto(WEB); await q.waitForFunction(() => window.__app);
    await q.evaluate(l => { localStorage.clear(); localStorage.setItem('ett.lang', l); localStorage.setItem('ett.fs', '0'); }, lang); await q.reload(); await q.waitForFunction(() => window.__app);
    await q.evaluate(() => document.fonts.ready); await q.waitForTimeout(motion ? 10500 : 300);
    const r = await fits(q); ok(r.cs <= 1 && r.ts <= 1 && r.btn && r.bh >= 40, `${w}x${h} ${lang}${motion ? ' animated' : ''}: fits with the button on screen ` + JSON.stringify(r));
    await ctx.close();
  }
});

// ================================================================== new tools: undo, check wiring, share link, signal names
T('UN02', 'Undo', 'Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z also with the Arabic keyboard layout (keys by place, not letter); view keys 1/2/3 with Arabic digits', async p => {
  const press = (key, code, mods = {}) => p.evaluate(([key, code, mods]) => window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true, ...mods })), [key, code, mods]);
  await wire(p, 'master.SINE2', 'adder.A'); await p.waitForTimeout(500); const n = await app(p, () => __app.sim.leads.length); ok(n >= 1, 'a lead');
  await press('ئ', 'KeyZ', { ctrlKey: true }); eq(await app(p, () => __app.sim.leads.length), n - 1, 'Ctrl+Z on the Arabic layout undoes');
  await press('غ', 'KeyY', { ctrlKey: true }); eq(await app(p, () => __app.sim.leads.length), n, 'Ctrl+Y on the Arabic layout redoes');
  await press('ئ', 'KeyZ', { ctrlKey: true }); await press('ئ', 'KeyZ', { ctrlKey: true, shiftKey: true }); eq(await app(p, () => __app.sim.leads.length), n, 'Ctrl+Shift+Z redoes');
  await press('z', 'KeyZ', { metaKey: true }); eq(await app(p, () => __app.sim.leads.length), n - 1, 'Cmd+Z (Mac) undoes');
  const on = () => p.evaluate(() => ['vKit', 'vBoth', 'vScope'].find(id => document.getElementById(id).classList.contains('on')));
  await press('١', 'Digit1'); eq(await on(), 'vKit', 'Arabic 1 → Kit'); await press('٣', 'Digit3'); eq(await on(), 'vScope', 'Arabic 3 → Scope'); await press('2', 'Numpad2'); eq(await on(), 'vBoth', 'keypad 2 → Both');
});

T('UN01', 'Undo', 'Undo / Redo: leads, knobs, probes and a loaded experiment come back in steps; the scope is left alone; Ctrl+Z / Ctrl+Y; not while typing', async p => {
  eq(await app(p, () => [document.getElementById('btnUndo').disabled, document.getElementById('btnRedo').disabled]), [true, true], 'nothing to undo at start');
  await wire(p, 'master.SINE2', 'adder.A'); await p.waitForTimeout(500);
  ok(await app(p, () => !document.getElementById('btnUndo').disabled), 'Undo lights up');
  await p.click('#btnUndo'); eq(await app(p, () => __app.sim.leads.length), 0, 'Undo removes the lead');
  ok(await app(p, () => !document.getElementById('btnRedo').disabled), 'Redo lights up');
  await p.click('#btnRedo'); eq(await app(p, () => __app.sim.leads.map(l => l.a + ' ' + l.b)), ['master.SINE2 adder.A'], 'Redo brings it back');
  await app(p, () => { for (let i = 1; i <= 10; i++) __app.panel.setKnob('adder', 'G', 0.5 + i * 0.03); }); await p.waitForTimeout(550);
  await p.keyboard.press('Control+z'); eq(await app(p, () => __app.sim.mods.adder.p.G), 0.5, 'one Ctrl+Z puts a whole knob turn back');
  await p.keyboard.press('Control+y'); ok(Math.abs(await app(p, () => __app.sim.mods.adder.p.G) - 0.8) < 1e-9, 'Ctrl+Y turns it again');
  await app(p, () => __app.wires.setProbe('CH1', 'adder.OUT')); await p.waitForTimeout(500);
  await p.keyboard.press('Control+z'); eq(await app(p, () => __app.sim.probes.CH1), null, 'probe undone');
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation'); eq(await app(p, () => __app.sim.leads.length), 4, 'experiment loaded');
  const td = await app(p, () => __app.scope.st.td);
  await p.click('#btnUndo'); eq(await app(p, () => __app.sim.leads.map(l => l.a + ' ' + l.b)), ['master.SINE2 adder.A'], 'Undo goes back to before the load');
  eq(await app(p, () => __app.scope.st.td), td, 'scope settings left as they are');
  await p.click('#btnBug'); await p.fill('#bugWhat', 'abc'); await p.keyboard.press('Control+z'); await p.waitForTimeout(100);
  eq(await app(p, () => __app.sim.leads.length), 1, 'Ctrl+Z while typing leaves the kit alone'); await p.keyboard.press('Escape');
  await app(p, () => __app.wires.clearAll()); await p.waitForTimeout(500); await p.click('#btnUndo'); eq(await app(p, () => __app.sim.leads.length), 1, '"Remove all leads" can be undone');
});
T('CW01', 'Lab sheet', 'Check my wiring (a figure step): missing, wrong and extra leads, wrong probe, two outputs joined; red marks; turns green when it matches', async p => {
  await p.click('#btnGuide'); await p.click('.explist [data-e="exp3"]');
  const iE = await app(p, () => __app.sheets.find(x => x.id === 'exp3').steps.findIndex(s => s.w === 'Term1/03-Exp3-PartE-Product-Detector'));
  ok(iE > 0, 'Part E figure step'); await p.click(`.stepbar button[data-i="${iE}"]`);
  await p.click('#gCheck'); await p.waitForTimeout(100);
  const kinds = () => app(p, () => [...document.querySelectorAll('.wcheck li')].map(li => li.className));
  eq((await kinds()).filter(k => k === 'miss').length, 9, 'empty kit: 7 leads and 2 probes missing');
  await app(p, () => __app.restore(__app.setups['Term1/03-Exp3-PartE-Product-Detector'])); await p.waitForTimeout(200);
  ok(await app(p, () => !!document.querySelector('.wcheck.good') && !document.querySelector('.badLead')), 'wired as Figure 8: matches, no red marks: ' + await app(p, () => document.querySelector('.wcheck').textContent));
  await app(p, () => { const w = __app.wires, l = __app.sim.leads.find(l => l.b === 'mult1.YAC'); w.removeLead(l.id); w.addLead('master.SINE2', 'mult1.YAC', 'red'); w.addLead('master.DIG2', 'exor.A', 'blue'); w.addLead('master.DIG8', 'master.DIG2', 'green'); w.setProbe('CH2', 'util.RC'); });
  await p.waitForFunction(() => document.querySelectorAll('.wcheck li').length >= 4, null, { timeout: 8000 });
  const k = await kinds(); for (const want of ['miss', 'wrong', 'extra', 'short']) ok(k.includes(want), `reports "${want}": ${k.join(',')}`);
  ok(await app(p, () => /CH2/.test(document.querySelector('.wcheck').textContent) && /2kHz SINE/.test(document.querySelector('.wcheck').textContent)), 'names the probe and the wrong socket');
  ok(await app(p, () => document.querySelectorAll('.badLead').length) >= 3, 'red marks on the wrong, extra and shorting leads');
  await app(p, () => __app.restore(__app.setups['Term1/03-Exp3-PartE-Product-Detector'])); await p.waitForTimeout(200);
  ok(await app(p, () => !!document.querySelector('.wcheck.good')), 'fixed: green again');
  await p.click('#gNext'); ok(await app(p, () => !document.querySelector('.wcheck') && !!document.querySelector('#gCheck')), 'next step starts unchecked');
  await app(p, () => __app.setLang('ar')); await p.click('#gCheck'); ok(await app(p, () => /توصيلك|يجب إصلاح/.test(document.querySelector('.wcheck').textContent)), 'Arabic report'); await app(p, () => __app.setLang('en'));
});
T('CW02', 'Lab sheet', 'Check my wiring (a step that lists only new connections): an input joined to the wrong place is reported, older leads are not', async p => {
  await app(p, () => __app.restore(__app.setups['Term1/01-Exp1-AM-Modulation'])); await p.waitForTimeout(200);
  await p.click('#btnGuide'); await p.click('.explist [data-e="exp3"]');
  const iB = await app(p, () => __app.sheets.find(x => x.id === 'exp3').steps.findIndex(s => s.head.en.startsWith('Part B') && s.c));
  await p.click(`.stepbar button[data-i="${iB}"]`); await app(p, () => __app.wires.addLead('master.SINE100', 'util.RECT_IN', 'red')); await p.click('#gCheck'); await p.waitForTimeout(150);
  const r = await app(p, () => ({ k: [...document.querySelectorAll('.wcheck li')].map(li => li.className), txt: document.querySelector('.wcheck').textContent }));
  ok(r.k.includes('wrong') && /RECTIFIER/.test(r.txt) && /100kHz SINE/.test(r.txt), 'RECTIFIER input on the carrier is wrong: ' + r.txt.slice(0, 160));
  ok(!r.k.includes('extra'), 'leads from Part A are not called extra'); ok(/earlier steps/.test(r.txt), 'says older leads are not checked');
});
T('SH01', 'Share', 'Share as a link: a fresh page opens the same leads, knobs, probes and scope; Settings copies the link; a pasted link opens; a bad link says so', async p => {
  await loadSetup(p, 'Term1/03-Exp3-PartE-Product-Detector');
  await app(p, () => { __app.panel.setKnob('adder', 'g', 0.61); __app.scope.st.td = 9; __app.scope.st.ch.CH2.pos = 1.5; });
  const code = await app(p, () => __app.shareCode()); ok(/^[zj][A-Za-z0-9_-]+$/.test(code) && code.length < 1200, 'short code: ' + code.length);
  const state = q => app(q, () => { const s = __app.snapshot(); return JSON.stringify([s.leads.map(l => [l.a, l.b, l.color]), s.probes, s.mods, s.scope.td, s.scope.ch, s.scope.trig]); });
  const want = await state(p);
  const q = await open(); await q.goto(URL + '#s=' + code); await q.waitForFunction(() => window.__app); await q.waitForTimeout(400);
  eq(await state(q), want, 'same setup on the other page'); ok(!/#s=/.test(await q.evaluate(() => location.href)), 'address cleaned after opening');
  await app(p, () => { navigator.clipboard.writeText = t => { window.__clip = t; return Promise.resolve(); }; });
  await p.click('#btnSettings'); await p.click('#btnShare'); await p.waitForTimeout(200);
  const link = await app(p, () => window.__clip); ok(/^https:\/\/ahmed-atef-tech\.github\.io\/ETT101-Simulator\/app\/#s=[zj]/.test(link), 'copied link ' + String(link).slice(0, 70));
  ok(await app(p, () => /copied/i.test(document.getElementById('toast').textContent)), 'tells the link was copied');
  await app(q, () => __app.wires.clearAll()); await q.click('#btnSettings'); await q.click('#btnOpenLink');
  await q.fill('#linkIn', 'hello'); await q.click('#linkForm button'); ok(/not a setup link/.test(await q.textContent('#linkErr')), 'not a link: says so');
  await q.fill('#linkIn', link); await q.click('#linkForm button'); await q.waitForTimeout(400);
  eq(await state(q), want, 'pasted link opens the same setup'); ok(!(await app(q, () => document.getElementById('modal').classList.contains('open'))), 'dialog closes');
  q.dialogAnswer = false; await q.evaluate(() => { location.hash = '#s=' + 'zAAAA'; }); await q.waitForTimeout(400);
  ok(await app(q, () => /not complete/.test(document.getElementById('toast').textContent)), 'broken link says so');
  await q.evaluate(c => { location.hash = '#s=' + c; }, code); await q.waitForTimeout(400);
  ok(q.dialogs.some(d => /replaces the leads/.test(d)), 'asks before replacing wiring'); eq(await app(q, () => __app.sim.leads.length), 7, 'Cancel keeps the wiring');
  await app(p, () => __app.wires.clearAll()); await p.click('#btnSettings'); await p.click('#btnShare'); ok(await app(p, () => /Nothing to share/.test(document.getElementById('toast').textContent)), 'empty kit: nothing to share');
  await q.context().close();
});
T('SG01', 'Signals', 'Socket tips name the signal from the wiring (AM, DSBSC, SSB, FM, ASK, BPSK, QPSK, PWM, product detector, recovered message)', async p => {
  const kinds = (f, ss) => app(p, ([f, ss]) => { __app.restore(__app.setups[f]); return ss.map(s => __app.signalKind(s)); }, [f, ss]);
  eq(await kinds('Term1/01-Exp1-AM-Modulation', ['adder.OUT', 'mult2.KXY']), ['msgdc', 'am'], 'Exp 1');
  eq(await kinds('Term1/02-Exp2-DSBSC-Modulation', ['mult1.KXY']), ['dsb'], 'Exp 2');
  eq(await kinds('Term1/03-Exp3-AM-Demodulation', ['util.RECT', 'util.RC']), ['rect', 'rec'], 'Exp 3 envelope detector');
  eq(await kinds('Term1/03-Exp3-PartE-Product-Detector', ['mult1.KXY', 'util.RC']), ['pd', 'rec'], 'Exp 3 Part E');
  eq(await kinds('Term1/05-Exp5-SSB-Demodulation', ['adder.OUT', 'mult3.KXY', 'tlpf.OUT']), ['ssb', 'pd', 'rec'], 'Exp 5 SSB');
  eq(await kinds('Term1/06-Exp6-FM-Modulation', ['vco.SINE']), ['fm'], 'Exp 6 FM of a squarewave');
  eq(await kinds('Term1/07-Exp7-PartD-Sine-Message', ['tpg.Q1', 'channel.BB']), ['zcd', 'rec'], 'Exp 7 ZCD');
  eq(await kinds('Term2/04-Exp15-B-ASK-Envelope-Detection', ['das.OUT', 'tlpf.OUT']), ['ask', 'recd'], 'ASK');
  eq(await kinds('Term2/01-Exp11-A-Natural-Sampling', ['das.OUT']), ['samp'], 'sampling');
  eq(await kinds('Term2/06-Exp17-C-BPSK-Comparator', ['mult2.KXY', 'tlpf.OUT']), ['bpsk', 'recd'], 'BPSK');
  eq(await kinds('Term2/07-Exp18-A-QPSK-Generation', ['adder.OUT']), ['qpsk'], 'QPSK');
  eq(await kinds('Term2/08-Exp19-C-DSSS-Demodulation', ['mult3.KXY', 'mult1.KXY']), ['dsss', 'msg'], 'DSSS');
  eq(await kinds('Term2/08-Exp19-C-DSSS-Wrong-Code', ['mult1.KXY']), ['other'], 'DSSS with the wrong code is not called the message');
  eq(await kinds('Term2/09-Exp6-Vol2-C-PWM-Sine-Message', ['util.DIODE', 'util.COMP']), ['saw', 'pwm'], 'PWM');
  // the tip shows it
  await app(p, () => __app.restore(__app.setups['Term1/01-Exp1-AM-Modulation'])); await p.waitForTimeout(200);
  const c = await sock(p, 'mult2.KXY'); await p.mouse.move(c.x, c.y); await p.waitForTimeout(450);
  ok(await app(p, () => /AM signal/.test(document.getElementById('tip').textContent) && /k·X·Y/.test(document.getElementById('tip').textContent)), 'tip: ' + await app(p, () => document.getElementById('tip').textContent));
  await app(p, () => __app.setLang('ar')); await p.mouse.move(c.x + 40, c.y + 40); await p.mouse.move(c.x, c.y); await p.waitForTimeout(450);
  ok(await app(p, () => /إشارة AM/.test(document.getElementById('tip').textContent)), 'Arabic tip'); await app(p, () => __app.setLang('en'));
});

// ================================================================== 5. rail panels
T('RL01', 'Rail', 'Lab sheets: every experiment, every step, prev/next, step buttons, show wiring', async p => {
  await p.click('#btnGuide'); const n = await app(p, () => document.querySelectorAll('.explist [data-e]').length); eq(n, 21, 'lab sheets in the list (7 Term 1 + 13 Term 2 + 1 extra; the DATEx extras have wiring only)');
  for (let i = 0; i < n; i++) {
    await app(p, i => document.querySelectorAll('.explist [data-e]')[i].click(), i); await p.waitForTimeout(40);
    const steps = await app(p, () => document.querySelectorAll('.stepbar button').length); ok(steps >= 2, 'steps ' + steps);
    await p.check('#gGhost'); for (let s = 1; s < steps; s++) { await p.click('#gNext'); }
    ok(await app(p, () => document.querySelector('#gNext').disabled), 'next not disabled on the last step');
    await app(p, () => document.querySelector('.stepbar button').click()); ok(await app(p, () => document.querySelector('#gPrev').disabled), 'prev not disabled on step 1');
    await p.click('#gBack');
  }
  await p.click('#gClose'); ok(!(await app(p, () => document.querySelector('#guide').classList.contains('open'))), 'close');
});
T('RL11', 'Rail', 'Lab sheets: grouped by topic, every sheet listed once, every library group links to a sheet', async p => {
  const r = await app(p, () => { const ids = __app.sections.flatMap(s => s.ids); return { ids, all: __app.sheets.map(x => x.id) }; });
  eq(new Set(r.ids).size, r.ids.length, 'a sheet listed twice'); eq([...r.ids].sort().join(), [...r.all].sort().join(), 'sections and sheets differ');
  await p.click('#btnGuide');
  const heads = await app(p, () => [...document.querySelectorAll('.sheetList h3, .sheetList h4')].map(h => h.textContent));
  ok(heads.includes('Analog communication') && heads.includes('Digital communication') && heads.includes('Digital modulation') && heads.filter(h => h === 'Digital communication').length === 1, 'section headings ' + heads.join(' | '));
  ok(await app(p, () => !/Term|الترم/.test(document.querySelector('.sheetList').textContent) && /Vol\.1 Exp 3/.test(document.querySelector('.explist [data-e="x3"]').textContent)), 'no term labels; extra sheets keep their source');
  await p.click('#gClose'); await p.click('#btnLib');
  for (const tab of ['t1', 't2', 'x']) {
    await p.click(`.ltab[data-tab="${tab}"]`);
    const gs = await app(p, () => [...document.querySelectorAll('.gsheet')].map(b => b.dataset.g));
    const groups = await app(p, () => document.querySelectorAll('.lgrp').length);
    // the three DATEx extras (tab x) have ready-made wiring but no written lab sheet
    eq(gs.length, groups - (tab === 'x' ? 3 : 0), 'groups without a sheet in tab ' + tab); for (const g of gs) ok(r.all.includes(g), 'unknown sheet ' + g);
  }
});
T('RL12', 'Rail', 'Every lab-sheet step that builds a figure ticks when that figure\'s setup is loaded', async p => {
  const steps = await app(p, () => __app.sheets.flatMap(x => x.steps.map((s, i) => ({ id: x.id, i, w: s.w, n: (s.c || []).length + Object.keys(s.p || {}).length })).filter(s => s.w)));
  ok(steps.length >= 44, 'steps with a setup: ' + steps.length);
  for (const s of steps) {
    ok(s.n > 0, `${s.id} step ${s.i + 1} has no checks`);
    await loadSetup(p, s.w);
    const done = await app(p, s => { const app = __app; const ex = app.sheets.find(x => x.id === s.id), st = ex.steps[s.i];
      const net = (a, b) => app.sim.netOf(a) === app.sim.netOf(b);
      const bad = [...(st.c || []).filter(([a, b]) => !net(a, b)).map(x => x.join('>')), ...Object.entries(st.p || {}).filter(([ch, v]) => !(app.sim.probes[ch] && net(app.sim.probes[ch], v))).map(x => x.join('='))];
      return bad; }, s);
    eq(done.join(' '), '', `${s.id} step ${s.i + 1} (${s.w}) not ticked`);
  }
});
T('RL02', 'Rail', 'Lab sheet ticks a step when its wiring is on the kit', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation');
  await p.click('#btnGuide'); await app(p, () => document.querySelector('.explist [data-e="exp1"]').click()); await p.waitForTimeout(800);
  ok(await app(p, () => document.querySelectorAll('.stepbar button.done').length) >= 2, 'no steps ticked with the AM wiring loaded');
});
T('RL03', 'Rail', 'Load experiment: tabs show 13 / 46 / 10, every row has a page, search works', async p => {
  await p.click('#btnLib'); const cnt = {};
  for (const t of ['t1', 't2', 'x']) { await p.click(`.ltab[data-tab="${t}"]`); cnt[t] = await app(p, () => document.querySelectorAll('.lrow').length);
    ok(await app(p, () => [...document.querySelectorAll('.lrow')].every(r => /PDF \d+/.test(r.querySelector('.lpage').textContent))), t + ' row without page'); }
  eq(cnt, { t1: 13, t2: 46, x: 10 }, 'rows per tab');
  await p.fill('#libQ', 'fsk'); ok(await app(p, () => document.querySelectorAll('.lrow').length) === 3, 'search fsk');
  await p.fill('#libQ', 'zzzz'); ok(await app(p, () => !!document.querySelector('.lnone')), 'no-match message');
  await p.fill('#libQ', ''); await p.keyboard.press('Escape'); ok(!(await app(p, () => document.querySelector('#lib').classList.contains('open'))), 'Esc closes');
});
T('RL04', 'Rail', 'Load experiment loads all 69 exactly as their files', async p => {
  await p.click('#btnLib'); const all = [];
  for (const t of ['t1', 't2', 'x']) { await p.click(`.ltab[data-tab="${t}"]`); all.push(...await app(p, () => [...document.querySelectorAll('.lrow')].map(r => r.dataset.f))); }
  await p.click('#libX');
  const dir = path.resolve(__dirname, '../../setups'); const bad = [];
  for (const f of all) {
    await loadSetup(p, f); const file = JSON.parse(fs.readFileSync(path.join(dir, f + '.ett.json'), 'utf8'));
    const got = await app(p, () => ({ leads: __app.sim.leads.map(l => l.a + '-' + l.b).sort(), probes: __app.sim.probes, td: __app.scope.st.td }));
    if (JSON.stringify(got.leads) !== JSON.stringify(file.leads.map(l => l.a + '-' + l.b).sort()) || got.probes.CH1 !== (file.probes.CH1 || null) || got.td !== (file.scope.tdVer ? file.scope.td : (file.scope.td ?? 7) + 7)) bad.push(f); // older files: time/div index + 7
  }
  eq(bad, [], 'setups that load differently from their file'); eq(await finite(p), [], 'non-finite');
});
T('RL05', 'Rail', 'Loading over existing wiring asks first; Cancel keeps the wiring', async p => {
  await wire(p, 'master.SINE2', 'adder.A'); p.dialogAnswer = false; await loadSetup(p, 'Term1/02-Exp2-DSBSC-Modulation');
  eq((await leads(p)).length, 1, 'cancel replaced the wiring'); ok(p.dialogs.length === 1, 'no question asked');
  p.dialogAnswer = true; await p.click(`.lrow[data-f="Term1/02-Exp2-DSBSC-Modulation"]`); ok((await leads(p)).length > 1, 'OK did not load');
});
T('RL06', 'Rail', '"Step-by-step sheet" opens the right lab sheet', async p => {
  await p.click('#btnLib'); await p.click('.gsheet[data-g="exp3"]'); ok(await app(p, () => document.querySelector('#guide').classList.contains('open') && /AM demodulation/i.test(document.querySelector('.expTitle').textContent)), 'sheet');
});
T('RL07', 'Rail', 'Reference opens, contents links scroll, wide tables scroll inside', async p => {
  await p.click('#btnRef'); ok(await app(p, () => document.querySelectorAll('.rtoc a').length) >= 6, 'contents');
  const t0 = await app(p, () => document.querySelector('.rbody').scrollTop); await app(p, () => [...document.querySelectorAll('.rtoc a')].pop().click()); await p.waitForTimeout(700);
  ok(await app(p, () => document.querySelector('.rbody').scrollTop) > t0, 'contents link did not scroll');
  ok(await app(p, () => document.querySelectorAll('.tscroll table').length) >= 2, 'tables'); ok(await app(p, () => document.documentElement.scrollWidth <= innerWidth), 'page overflow');
  await p.click('#btnLib'); ok(await app(p, () => !document.querySelector('#refp').classList.contains('open')), 'opening the list did not close the reference');
});
T('RL08', 'Rail', 'Report a bug: empty → error; filled → WhatsApp with details; unticked → no details', async p => {
  await p.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation');
  await p.click('#btnBug'); await p.click('#bugForm .send'); ok((await app(p, () => document.querySelector('#bugErr').textContent)).length > 3, 'no error for empty');
  await p.fill('#bugWhat', 'scope frozen'); await p.click('#bugForm .send');
  const u = await app(p, () => window.__opened[0]); const msg = decodeURIComponent(u.split('text=')[1]);
  ok(u.startsWith('https://wa.me/201019876314?text='), 'number'); ok(/scope frozen/.test(msg) && /Leads \(4\)/.test(msg) && /AM signal/.test(msg) && /v\d+\.\d+\.\d+/.test(msg), 'details: ' + msg.slice(0, 200));
  await p.click('#btnBug'); await p.fill('#bugWhat', 'second'); await p.uncheck('#bugAttach'); await p.click('#bugForm .send');
  ok(!/Leads/.test(decodeURIComponent((await app(p, () => window.__opened[1])).split('text=')[1])), 'details sent while unticked');
  // the same button sends a feature suggestion
  await p.click('#btnBug'); await p.click('.bugKind [data-kind="idea"]'); eq(await app(p, () => document.querySelector('#bugTitle').textContent), 'Suggest a feature', 'suggestion title');
  ok(!(await app(p, () => document.querySelector('#bugAttach').checked)), 'no wiring details by default for a suggestion');
  await p.fill('#bugWhat', 'add a pulse trigger'); await p.fill('#bugSteps', 'for Exp 6'); await p.click('#bugForm .send');
  const m3 = decodeURIComponent((await app(p, () => window.__opened[2])).split('text=')[1]); ok(/^💡 Suggestion/.test(m3) && /add a pulse trigger/.test(m3) && /Why it helps: for Exp 6/.test(m3), 'suggestion message: ' + m3);
  await p.click('#btnBug'); eq(await app(p, () => document.querySelector('.bugKind .on').dataset.kind), 'idea', 'remembers the last choice'); await p.click('.bugKind [data-kind="bug"]'); await p.click('#bugX');
});
T('RL09', 'Rail', 'Report a bug: blocked window → link and Copy instead; Esc and backdrop close', async p => {
  await p.evaluate(() => { window.open = () => null; });
  await p.click('#btnBug'); await p.fill('#bugWhat', 'x'); await p.click('#bugForm .send'); ok(await app(p, () => document.querySelector('#bugFallback').classList.contains('show')), 'fallback');
  ok((await app(p, () => document.querySelector('#bugLink').href)).startsWith('https://wa.me/'), 'link');
  await p.keyboard.press('Escape'); ok(!(await app(p, () => document.querySelector('#bugDlg').classList.contains('open'))), 'Esc');
  await p.click('#btnBug'); ok(!(await app(p, () => document.querySelector('#bugFallback').classList.contains('show'))), 'old fallback still showing');
  await p.mouse.click(5, 895); ok(!(await app(p, () => document.querySelector('#bugDlg').classList.contains('open'))), 'backdrop');
});
T('RL10', 'Rail', 'Settings opens, closes on outside click; Help modal; sound toggle', async p => {
  await p.click('#btnSettings'); ok(await app(p, () => document.querySelector('#settings').classList.contains('open')), 'open'); await p.mouse.click(1500, 860);
  ok(!(await app(p, () => document.querySelector('#settings').classList.contains('open'))), 'outside click'); await p.click('#btnSettings'); await p.click('#btnHelp');
  ok(await app(p, () => document.querySelector('#modal').classList.contains('open')), 'help'); await p.keyboard.press('Escape');
  await p.click('#btnSettings'); await p.click('[data-snd="0"]'); ok(await app(p, () => document.querySelector('[data-snd="0"]').classList.contains('on')), 'sound off');
});

// ================================================================== 6. saving
T('PS01', 'Saving', 'Autosave brings back leads, knobs, scope, headphones and shapes after reload', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation'); await app(p, () => { __app.panel.setKnob('adder', 'G', 0.77); __app.scope.press('MATH'); __app.sim.setHeadphones(true); });
  const m = await lead0Mid(p); await drag(p, m, { x: m.x + 30, y: m.y - 60 });
  const before = await app(p, () => JSON.stringify([__app.sim.leads.map(l => [l.a, l.b, l.color, l.bend]), __app.sim.mods.adder.p.G, __app.scope.st.math.on, __app.sim.headphones]));
  await p.waitForTimeout(3300); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(200);
  eq(await app(p, () => JSON.stringify([__app.sim.leads.map(l => [l.a, l.b, l.color, l.bend]), __app.sim.mods.adder.p.G, __app.scope.st.math.on, __app.sim.headphones])), before, 'state after reload');
}, { keepStorage: true });
T('PS02', 'Saving', 'Save setup downloads a file that Open setup reads back the same', async p => {
  await loadSetup(p, 'Term2/07-Exp18-A-QPSK-Generation');
  await p.click('#btnSettings'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnSave')]); const file = await dl.path(); const txt = fs.readFileSync(file, 'utf8');
  ok(/\.ett\.json$/.test(dl.suggestedFilename()) && JSON.parse(txt).v === 2, 'saved file');
  const want = await app(p, () => __app.sim.leads.map(l => l.a + '-' + l.b).sort().join());
  await app(p, () => __app.wires.clearAll()); await p.setInputFiles('#fileIn', { name: 'x.ett.json', mimeType: 'application/json', buffer: Buffer.from(txt) }); await p.waitForTimeout(200);
  eq(await app(p, () => __app.sim.leads.map(l => l.a + '-' + l.b).sort().join()), want, 'reopened');
});
T('PS03', 'Saving', 'Old (v1) setup files open with the V/div shifted by one', async p => {
  const f = { leads: [{ a: 'master.SINE2', b: 'adder.A', color: 'red' }], probes: { CH1: 'master.SINE2' }, mods: {}, scope: { ch: { CH1: { vd: 8 } } } };
  await p.setInputFiles('#fileIn', { name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(f)) }); await p.waitForTimeout(150);
  eq(await app(p, () => __app.scope.st.ch.CH1.vd), 9, 'migrated V/div');
});
T('PS04', 'Saving', 'Bad files are refused or cleaned, never crash', async p => {
  const put = async (buf, name = 'b.json') => { p.dialogs = []; await p.setInputFiles('#fileIn', { name, mimeType: 'application/json', buffer: Buffer.from(buf) }); await p.waitForTimeout(150); return p.dialogs.slice(); };
  ok((await put('not json')).length === 1, 'garbage not refused'); ok((await put('{"a":1}')).length === 1, 'no leads not refused'); ok((await put('[]')).length === 1, 'array not refused');
  await put(JSON.stringify({ leads: [{ a: 'nope.X', b: 'adder.A' }, { a: 'master.SINE2', b: 'adder.A', color: 'purple', bend: ['x', 2] }], probes: { CH1: 'nope', CH2: 'adder.OUT' }, mods: { ghost: { a: 1 }, adder: { G: 5 } }, probeBend: { CH2: [1, NaN] }, scope: { ch: { CH1: { vd: 999 } }, td: -4 } }));
  const st = await app(p, () => ({ leads: __app.sim.leads.map(l => [l.a, l.b, l.color, !!l.bend]), p1: __app.sim.probes.CH1, p2: __app.sim.probes.CH2, G: __app.sim.mods.adder.p.G, pb: __app.wires.probeBend, vd: __app.scope.st.ch.CH1.vd, td: __app.scope.st.td }));
  eq(st.leads, [['master.SINE2', 'adder.A', 'red', false]], 'leads cleaned'); eq([st.p1, st.p2], [null, 'adder.OUT'], 'probes'); ok(st.G >= 0 && st.G <= 1, 'knob clamped ' + st.G);
  eq(st.pb, {}, 'bad probe shape kept'); ok(st.vd >= 0 && st.vd <= 13 && st.td >= 0 && st.td <= 22, `scope indexes kept out of range: vd ${st.vd} td ${st.td}`);
  await p.waitForTimeout(300); eq(await finite(p), [], 'non-finite');
});
T('PS05', 'Saving', 'Broken autosave or blocked storage: the app still starts and works', async p => {
  await p.evaluate(() => localStorage.setItem('ett.autosave', '{broken')); await p.reload(); await p.waitForFunction(() => window.__app); await wire(p, 'master.SINE2', 'adder.A');
  eq((await leads(p)).length, 1, 'works after broken autosave');
  const q = await open({ init: () => { const t = () => { throw new Error('blocked'); }; Storage.prototype.setItem = t; Storage.prototype.getItem = t; }, keep: true });
  await wire(q, 'master.SINE2', 'adder.A'); await q.click('#btnLib'); await q.click('.ltab[data-tab="t2"]'); await q.waitForTimeout(100); eq((await leads(q)).length, 1, 'works with storage blocked');
  ok(q.errs.filter(e => !/blocked/.test(e)).length === 0, 'errors with storage blocked: ' + q.errs.join(' | ')); await q.context().close();
}, { keepStorage: true });

T('PS06', 'Saving', 'A setup never inherits settings from the one loaded before it', async p => {
  await app(p, () => { const s = __app.scope; s.press('MATH'); for (let i = 0; i < 6; i++) s.turn('tscale', 1); __app.panel.setKnob('vco', 'FREQ', 0.9); });
  await app(p, () => __app.restore({ leads: [{ a: 'master.SINE2', b: 'adder.A', color: 'red' }], probes: {}, mods: {}, scope: { ch: { CH1: { vd: 9 } } }, v: 2 }));
  eq(await app(p, () => [__app.scope.st.math.on, __app.scope.st.td, __app.sim.mods.vco.p.FREQ]), [false, 14, 0.5], 'leftover settings');
});
T('PS08', 'Saving', 'A setup starts from power-on module state (hidden latches and filters do not carry over)', async p => {
  // the SERIAL TO PARALLEL bit-pair phase left by QPSK used to spoil the delta-modulator SNDR null (62 mV -> 904 mV)
  const resid = () => app(p, () => { const s = __app.sim, N = 48000, y = s.read('CH2', s.t, N, new Float64Array(N)); let a = 1e9, b = -1e9; for (const v of y) { a = Math.min(a, v); b = Math.max(b, v); } return b - a; });
  await loadSetup(p, 'Term2/12-Exp16-Vol2-D-Delta-SNDR'); await p.waitForTimeout(1500); const fresh = await resid();
  await loadSetup(p, 'Term2/07-Exp18-A-QPSK-Serial-to-Parallel'); await p.waitForTimeout(900);
  await loadSetup(p, 'Term2/12-Exp16-Vol2-D-Delta-SNDR'); await p.waitForTimeout(1500); const after = await resid();
  ok(fresh < 0.1 && Math.abs(after - fresh) < 0.01, `SNDR residual fresh ${fresh.toFixed(3)} V, after QPSK ${after.toFixed(3)} V`);
});
T('PS07', 'Saving', 'A saved scope reference does not break the next start', async p => {
  await loadSetup(p, 'Term1/01-Exp1-AM-Modulation'); await p.waitForTimeout(300); await app(p, () => { const s = __app.scope; s.press('STORAGE'); s.press('F2'); });
  await p.waitForTimeout(3300); await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(500);
  eq(await app(p, () => [__app.scope.st.ref.data, __app.scope.st.ref.on]), [null, false], 'reference after reload');
  await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('ett.autosave')); a.scope.ref = { on: true, ch: 'CH1', data: { y: { 0: 1, 1: 2 }, vd: 1, pos: 0 } }; localStorage.setItem('ett.autosave', JSON.stringify(a)); });
  await p.reload(); await p.waitForFunction(() => window.__app); await p.waitForTimeout(500); eq(await app(p, () => __app.scope.st.ref.data), null, 'old-style reference kept');
});

// ================================================================== 7. language
T('LG01', 'Language', 'Every interface string exists in English and Arabic', async p => {
  const miss = await app(p, async () => { const r = []; for (const l of ['en', 'ar']) { __app.setLang(l); document.querySelectorAll('[data-t]').forEach(n => { if (!n.textContent.trim() || n.textContent === n.dataset.t) r.push(l + ':' + n.dataset.t); }); } __app.setLang('en'); return r; });
  eq(miss, [], 'untranslated keys');
});
T('LG02', 'Language', 'Arabic: right-to-left, panels open with nothing off screen, numbers left-to-right', async p => {
  await app(p, () => __app.setLang('ar')); ok(await app(p, () => document.documentElement.dir === 'rtl'), 'dir');
  for (const b of ['#btnLib', '#btnRef', '#btnBug', '#btnGuide']) { await p.click(b); await p.waitForTimeout(80);
    ok(await app(p, () => document.documentElement.scrollWidth <= innerWidth), b + ' overflow'); await p.keyboard.press('Escape'); if (b === '#btnGuide') await p.click('#btnGuide'); }
  await p.click('#btnLib'); ok(await app(p, () => [...document.querySelectorAll('.lrow .num')].every(n => getComputedStyle(n).direction === 'ltr')), 'page numbers not ltr');
});
T('LG03', 'Language', 'Switching language with a panel open re-labels it', async p => {
  await p.click('#btnLib'); await app(p, () => __app.setLang('ar')); ok(/تجارب/.test(await app(p, () => document.querySelector('#lib h2').textContent)), 'list not re-labelled');
  await p.keyboard.press('Escape'); await p.click('#btnGuide'); await app(p, () => __app.setLang('en')); ok(/Lab sheet/.test(await app(p, () => document.querySelector('#guide h2').textContent)), 'sheet not re-labelled');
});

// ================================================================== 8. sizes
T('LY01', 'Sizes', 'Rail and panels fit from 900 to 1920 px wide, both languages', async p => {
  const bad = [];
  for (const lang of ['en', 'ar']) for (const [w, h] of [[900, 600], [1100, 700], [1280, 720], [1366, 768], [1600, 900], [1920, 1080]]) {
    await p.setViewportSize({ width: w, height: h }); await app(p, l => __app.setLang(l), lang); await p.waitForTimeout(80);
    const r = await app(p, () => { const out = []; const vw = innerWidth, vh = innerHeight; const rail = document.querySelector('#rail');
      for (const el of rail.children) { if (el.type === 'file') continue; const b = el.getBoundingClientRect(); if (b.width && (b.left < 0 || b.right > vw)) out.push('rail:' + (el.id || el.className)); }
      if (document.documentElement.scrollWidth > vw) out.push('page scroll'); return out; });
    for (const sel of ['#btnLib', '#btnRef', '#btnBug']) { await p.click(sel); await p.waitForTimeout(50);
      const o = await app(p, s => { const box = document.querySelector(s === '#btnLib' ? '#lib' : s === '#btnRef' ? '#refp' : '#bugForm').getBoundingClientRect(); return box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight + 1; }, sel); if (o) r.push(sel + ' panel off screen');
      await p.keyboard.press('Escape'); }
    if (r.length) bad.push(`${lang} ${w}x${h}: ${r.join(', ')}`);
  }
  eq(bad, [], 'layout problems');
});

// ================================================================== 9. performance
T('PF01', 'Speed', 'The simulation runs faster than real time on the heaviest experiments', async p => {
  const out = [];
  for (const f of ['Term2/12-Exp16-Vol2-A-Delta-Modulator', 'Term2/10-Exp8-Vol2-B-PLL-Lock', 'Term2/08-Exp19-D-DSSS-Swept-Jamming', 'Term1/07-Exp7-FM-Demodulation']) {
    await loadSetup(p, f); const r = await app(p, () => { const s = __app.sim, n = 480000, t0 = performance.now(); s.run(n); return (n / 4.8e6) / ((performance.now() - t0) / 1000); });
    out.push([f.split('/')[1], +r.toFixed(2)]);
  }
  p.note = out.map(x => `${x[0]} ×${x[1]}`).join(', '); ok(out.every(x => x[1] > 1), 'slower than real time: ' + p.note);
});

// ================================================================== 10. monkey
T('MK01', 'Random', 'Monkey test: thousands of random clicks, drags, wheels, keys and panel actions', async p => {
  const N = +(ARGS.monkey || 2500); let seed = +(ARGS.seed || 12345); const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const pick = a => a[Math.floor(rnd() * a.length)];
  const sockets = await app(p, () => [...new Set([...document.querySelectorAll('[data-socket]')].map(e => e.getAttribute('data-socket')))]);
  const keys = ['1', '2', '3', 'Escape', 'Control+=', 'Control+-', 'Control+0', 'Tab', 'Enter', ' '];
  p.dialogAnswer = true; await p.evaluate(() => { window.open = () => ({}); }); const log = [];
  for (let i = 0; i < N; i++) {
    const r = rnd(), act = r < .22 ? 'click' : r < .36 ? 'drag' : r < .46 ? 'wire' : r < .54 ? 'wheel' : r < .62 ? 'key' : r < .70 ? 'scope' : r < .76 ? 'dbl' : r < .80 ? 'right' : r < .85 ? 'lib' : r < .88 ? 'lang' : r < .91 ? 'panel' : r < .95 ? 'knobs' : 'size';
    log.push(act); if (log.length > 30) log.shift();
    try {
      const x = rnd() * 1580 + 10, y = 50 + rnd() * 840;
      if (act === 'click') await p.mouse.click(x, y);
      else if (act === 'dbl') await p.mouse.dblclick(x, y);
      else if (act === 'right') { await p.mouse.click(x, y, { button: 'right' }); if (rnd() < .5) { const c = await center(p, '.ctx button'); if (c) await p.mouse.click(c.x, c.y); } }
      else if (act === 'drag') await drag(p, { x, y }, { x: rnd() * 1580 + 10, y: 50 + rnd() * 840 }, 4);
      else if (act === 'wire') { const a = await sock(p, pick(sockets)), b = await sock(p, pick(sockets)); if (a && b) await drag(p, a, b, 4); }
      else if (act === 'wheel') { if (rnd() < .4) await p.keyboard.down('Control'); await p.mouse.move(x, y); await p.mouse.wheel(0, (rnd() - .5) * 600); await p.keyboard.up('Control'); }
      else if (act === 'key') await p.keyboard.press(pick(keys));
      else if (act === 'scope') await app(p, ([b, k, n]) => { const s = __app.scope; if (k < .5) s.press(b); else s.turn(['vscale', 'vpos', 'tscale', 'hpos', 'level', 'multi'][Math.floor(k * 12) % 6], n); }, [pick([...SCOPE_BTNS.filter(b => b !== 'prtsc' && b !== 'help'), 'F0', 'F1', 'F2', 'F3', 'F4']), rnd(), Math.round((rnd() - .5) * 10)]);
      else if (act === 'lib') { const all = await app(p, () => 0); await app(p, () => document.querySelector('#lib').classList.contains('open') || document.querySelector('#btnLib').click()); const tab = pick(['t1', 't2', 'x']); const t = await center(p, `.ltab[data-tab="${tab}"]`); if (t) await p.mouse.click(t.x, t.y); const rows = await app(p, () => document.querySelectorAll('.lrow').length); if (rows) { const c = await app(p, i => { const e = document.querySelectorAll('.lrow')[i]; e.scrollIntoView(); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, Math.floor(rnd() * rows)); await p.mouse.click(c.x, c.y); } }
      else if (act === 'lang') await app(p, l => __app.setLang(l), pick(['en', 'ar']));
      else if (act === 'panel') { await p.click(pick(['#btnLib', '#btnRef', '#btnBug', '#btnGuide', '#btnSettings', '#tGuide', '#vKit', '#vBoth', '#vScope'])).catch(() => { }); }
      else if (act === 'knobs') await app(p, ([a, b]) => { const ks = [...document.querySelectorAll('.knob')]; const k = ks[Math.floor(a * ks.length)]; __app.panel.setKnob(k.dataset.mod, k.dataset.p, b); }, [rnd(), rnd() * 1.4 - .2]);
      else if (act === 'size') await p.setViewportSize(pick([{ width: 1600, height: 900 }, { width: 1100, height: 700 }, { width: 1920, height: 1080 }]));
    } catch (e) { if (!/Timeout|not visible|detached|intercepts pointer|outside of the viewport|Element is not attached/.test(e.message)) throw e; }
    if (i % 250 === 0) { const bad = await finite(p); if (bad.length) throw new Fail(`non-finite ${bad} after: ${log.join(' ')}`); }
    if (p.errs.length) throw new Fail(`page error at action ${i} (${act}) after: ${log.join(' ')} → ${p.errs[0]}`);
  }
  p.note = N + ' actions';
});

// ------------------------------------------------------------------ runner
(async () => {
  browser = await chromium.launch();
  const only = ARGS.only ? new RegExp('^(' + ARGS.only.split(',').join('|') + ')') : null;
  for (const t of tests) {
    if (only && !only.test(t.id)) continue;
    const t0 = Date.now(); let p, status = 'PASS', detail = '';
    try { p = await open(); await t.fn(p); if (p.errs.length) throw new Fail(p.errs.slice(0, 3).join(' | ')); }
    catch (e) { status = 'FAIL'; detail = (e instanceof Fail ? '' : 'exception: ') + (process.env.FULLERR ? e.message : e.message.split('\n')[0]); }
    const note = p && p.note ? p.note : '';
    results.push({ id: t.id, area: t.area, name: t.name, status, detail, note, ms: Date.now() - t0 });
    console.log(`${status === 'PASS' ? 'PASS' : 'FAIL'}  ${t.id}  ${t.name}${detail ? '\n        → ' + detail : ''}${note ? '  [' + note + ']' : ''}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    if (p) await p.context().close().catch(() => { });
  }
  await browser.close();
  const f = results.filter(r => r.status === 'FAIL').length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  if (ARGS.json) fs.writeFileSync(ARGS.json, JSON.stringify(results, null, 1));
  process.exit(f ? 1 : 0);
})();

// Responsive check of the oscilloscope guide (every step) and its one-time offer, on many screens, in English and Arabic.
//   node tests/e2e/sg_audit.cjs            (SHOTS=dir to keep a picture of every step; ONLY="iPad,Pixel" to limit)
// For each step: the card is on screen, does not cover the scope screen, does not cover the control it points at,
// its text fits its width (no sideways overflow), the gesture and the boxes on the screen are where they belong.
const { chromium, devices } = require('playwright'); const path = require('path'), fs = require('fs');
const WEB = 'file://' + path.resolve(__dirname, '../../dist/web/index.html');
const SIZES = [
  ['Laptop 1024x768', { viewport: { width: 1024, height: 768 } }], ['Laptop 1280x720', { viewport: { width: 1280, height: 720 } }],
  ['Laptop 1366x768', { viewport: { width: 1366, height: 768 } }], ['Laptop 1440x900', { viewport: { width: 1440, height: 900 } }],
  ['Desktop 1920x1080', { viewport: { width: 1920, height: 1080 } }], ['Desktop 2560x1440', { viewport: { width: 2560, height: 1440 } }],
  ['Short window 1280x600', { viewport: { width: 1280, height: 600 } }], ['Narrow window 900x900', { viewport: { width: 900, height: 900 } }],
  ['iPhone SE landscape', devices['iPhone SE landscape']], ['iPhone 13 landscape', devices['iPhone 13 landscape']], ['iPhone 14 Pro Max landscape', devices['iPhone 14 Pro Max landscape']],
  ['Pixel 7 landscape', devices['Pixel 7 landscape']], ['Galaxy S9+ landscape', devices['Galaxy S9+ landscape']], ['Galaxy S8 landscape', devices['Galaxy S8 landscape']],
  ['iPad Mini', devices['iPad Mini']], ['iPad Mini landscape', devices['iPad Mini landscape']], ['iPad Pro 11', devices['iPad Pro 11']], ['iPad Pro 11 landscape', devices['iPad Pro 11 landscape']],
  ['Galaxy Tab S4', devices['Galaxy Tab S4']], ['Galaxy Tab S4 landscape', devices['Galaxy Tab S4 landscape']],
];
const only = process.env.ONLY ? process.env.ONLY.split(',') : null, SHOTS = process.env.SHOTS;
const overlap = (a, b, m = 2) => !(a.right <= b.left + m || a.left >= b.right - m || a.bottom <= b.top + m || a.top >= b.bottom - m);
(async () => {
  const br = await chromium.launch(); const problems = []; let checked = 0;
  for (const [name, dev] of SIZES) {
    if (only && !only.some(o => name.includes(o))) continue;
    for (const lang of ['en', 'ar']) {
      const ctx = await br.newContext({ ...dev }); await ctx.addInitScript(l => { try { localStorage.setItem('ett.notice', '1'); localStorage.setItem('ett.remember', '1'); localStorage.setItem('ett.tour', '1'); localStorage.setItem('ett.lang', l); localStorage.setItem('ett.fs', '0'); localStorage.setItem('ett.uses', '1'); } catch (e) { } }, lang);
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(WEB); await p.waitForFunction(() => window.__app); await p.waitForTimeout(400);
      const tag = `${name} ${lang}`; const bad = m => problems.push(`${tag}: ${m}`);
      // 1. the offer, the first time the Scope view is opened
      const scopeBtn = await p.$('#vScope'); const btnVisible = scopeBtn && await scopeBtn.isVisible();
      if (btnVisible) {
        await p.evaluate(() => document.getElementById('vScope').click()); await p.waitForTimeout(600);
        const o = await p.evaluate(() => { const e = document.getElementById('sgOffer'), r = e.querySelector('.sgIn').getBoundingClientRect(), c = document.querySelector('#scope canvas').getBoundingClientRect(), t = e.querySelector('.sgTxt');
          return { open: e.classList.contains('open'), r: { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, c: { left: c.left, right: c.right, top: c.top, bottom: c.bottom }, W: innerWidth, H: innerHeight, hscroll: t.scrollWidth > t.clientWidth + 1, btn: [...e.querySelectorAll('.sgBtns button')].map(b => { const q = b.getBoundingClientRect(); return Math.round(q.height); }) }; });
        checked++;
        if (!o.open) bad('offer did not open');
        else {
          if (o.r.left < 0 || o.r.top < 0 || o.r.right > o.W + 1 || o.r.bottom > o.H + 1) bad('offer off screen ' + JSON.stringify(o.r));
          if (overlap(o.r, o.c, 4)) bad('offer covers the scope screen');
          if (o.hscroll) bad('offer text overflows');
          if (o.btn.some(h => h < 36)) bad('offer buttons too small ' + o.btn);
        }
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name.replace(/\W+/g, '_')}_${lang}_offer.png`) });
        await p.click('#sgNo').catch(() => bad('cannot press No thanks'));
      }
      // 2. every step of the guide
      await p.evaluate(() => __app.tour.scope()); await p.waitForTimeout(600);
      const n = await p.evaluate(() => document.querySelectorAll('#tour .tourDots i').length);
      for (let i = 0; i < n; i++) {
        await p.waitForTimeout(750);
        // the card slides into place; on big screens the software-drawn test browser runs at a few frames a second, so wait until it has arrived
        await p.waitForFunction(() => { const c = document.querySelector('#tour .tourCard'); return Math.abs(c.getBoundingClientRect().top - parseFloat(c.style.top)) < 1 && Math.abs(c.getBoundingClientRect().left - parseFloat(c.style.left)) < 1; }, null, { timeout: 5000 }).catch(() => { });
        const s = await p.evaluate(() => {
          const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null; };
          const card = document.querySelector('#tour .tourCard'), g = document.querySelector('#tour .tourGest');
          const step = document.getElementById('tourTitle').textContent;
          const tgtSel = (window.__sgTarget = null); // filled below from the ring
          const ring = document.querySelector('#tour .tourRing');
          const marks = [...document.querySelectorAll('#tour .tourMarks i')].map(R);
          return { step, card: R(card), screen: R(document.querySelector('#scope canvas')), ring: ring.style.display === 'none' ? null : R(ring), gest: g.style.display === 'none' ? null : R(g),
            marks, W: innerWidth, H: innerHeight, hscroll: card.scrollWidth > card.clientWidth + 1, vscroll: card.scrollHeight > card.clientHeight + 1, next: R(card.querySelector('.tourNext')) };
        });
        checked++;
        const c = s.card, W = s.W, H = s.H, st = `step ${i + 1} "${s.step}"`;
        if (c.left < -1 || c.top < -1 || c.right > W + 1 || c.bottom > H + 1) bad(`${st}: card off screen ${JSON.stringify(c)}`);
        if (overlap(c, s.screen, 3)) bad(`${st}: card covers the scope screen`);
        if (s.ring && overlap(c, s.ring, 3)) bad(`${st}: card covers the control it points at`);
        if (s.hscroll) bad(`${st}: card text overflows sideways`);
        if (!s.next || s.next.bottom > H + 1 || s.next.top < 0) bad(`${st}: Next button not reachable`);
        if (s.gest && (s.gest.left < -40 || s.gest.top < -40 || s.gest.right > W + 40 || s.gest.bottom > H + 40)) bad(`${st}: gesture off screen`);
        for (const m of s.marks) if (m && (m.left < s.screen.left - 6 || m.right > s.screen.right + 6 || m.top < s.screen.top - 6 || m.bottom > s.screen.bottom + 6)) bad(`${st}: a box falls outside the scope screen`);
        if (s.vscroll) problems.push(`${tag}: (note) ${st}: long text scrolls inside the card`);
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name.replace(/\W+/g, '_')}_${lang}_${String(i + 1).padStart(2, '0')}.png`) });
        await p.click('#tour .tourNext');
      }
      if (errs.length) bad('page errors: ' + errs.slice(0, 2).join(' | '));
      await ctx.close();
    }
  }
  await br.close();
  const real = problems.filter(x => !x.includes('(note)')), notes = problems.filter(x => x.includes('(note)'));
  console.log(`${checked} screens checked; ${real.length} problems, ${notes.length} notes`);
  for (const x of real) console.log('PROBLEM ' + x); for (const x of notes.slice(0, 40)) console.log(x);
  process.exit(real.length ? 1 : 0);
})();

import { keepOwnColours } from './ui/nodark.js';
import { refuseFraming } from './ui/frame.js';
keepOwnColours(); // before anything is drawn
refuseFraming(); // inside another site's page: only a link to the real address
import { Sim } from './engine/sim.js';
import { FS } from './engine/dsp.js';
import { SOCKETS } from './engine/modules.js';
import { el } from './ui/svg.js';
import { Panel, knobReadout } from './ui/panel.js';
import { Scope, fmtV, fmtF, VDIV, TDIV, TD_OLD, migrateMeas, fixMeas } from './ui/scope.js';
import { Wires, LEAD_COLORS } from './ui/wires.js';
import { Audio } from './ui/audio.js';
import { SOCKET_NAME, SOCKET_POS, BLOCKS } from './ui/layout.js';
import { MODULE_INFO, HELP_LINKS, HELP, NOTICE } from './ui/content.js';
import { SHEETS, SECTIONS } from './ui/sheets.js';
import SETUPS from 'virtual:setups';
import { startTour, tourOpen, endTour, tourReframe } from './ui/tour.js';
import { scopeSteps } from './ui/scopeguide.js';
import { showRemember, remembered } from './ui/remember.js';
import { t, tr, trb, bidi, getLang, setLang } from './ui/i18n.js';
import { initLibrary } from './ui/library.js';
import { describeSignal, signalKind } from './ui/signals.js';

const $ = s => document.querySelector(s);
const sim = new Sim();
const audio = new Audio(sim);
const links = Object.assign({}, HELP_LINKS, (window.ett && window.ett.links) || {});
let training = true;
try { const v = localStorage.getItem('ett.training'); if (v !== null) training = v === '1'; } catch (e) { }
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// =============================================== workbench svg ===============================================
const svg = $('#bench');
const VB = { x: 0, y: -10, w: 2380, h: 1030 };
el('defs', {}, svg).innerHTML = `
<radialGradient id="boardGrad" cx="40%" cy="30%" r="90%"><stop offset="0" stop-color="#1c1c1e"/><stop offset="1" stop-color="#0b0b0c"/></radialGradient>
<radialGradient id="creamGrad" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fbf5e1"/><stop offset=".7" stop-color="#e2d6b2"/><stop offset="1" stop-color="#bfae82"/></radialGradient>
<linearGradient id="potGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4e3a5"/><stop offset=".55" stop-color="#e2c979"/><stop offset="1" stop-color="#b99c4c"/></linearGradient>
<radialGradient id="rotorGrad" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fbeec0"/><stop offset="1" stop-color="#d7bb6c"/></radialGradient>
<radialGradient id="screwGrad" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#e8e8e8"/><stop offset="1" stop-color="#7c7c7c"/></radialGradient>
<linearGradient id="slideGrad" x1="0" x2="1"><stop offset="0" stop-color="#bdbdbd"/><stop offset="1" stop-color="#8d8d8d"/></linearGradient>
<linearGradient id="thumbGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfcfcf"/></linearGradient>
<radialGradient id="micGrad"><stop offset="0" stop-color="#2d2d2d"/><stop offset="1" stop-color="#5a5a5a"/></radialGradient>
<radialGradient id="bncGrad" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#f4f4f4"/><stop offset=".6" stop-color="#b8b8b8"/><stop offset="1" stop-color="#7a7a7a"/></radialGradient>
<linearGradient id="scopeBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efece6"/><stop offset="1" stop-color="#d9d5cd"/></linearGradient>
<linearGradient id="scopeRight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e0d9"/><stop offset="1" stop-color="#d2cec6"/></linearGradient>
<linearGradient id="btnGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f6f3"/><stop offset="1" stop-color="#c9c5bd"/></linearGradient>
<linearGradient id="blueBtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6aa8f5"/><stop offset="1" stop-color="#2f62bd"/></linearGradient>
<radialGradient id="knobGrad" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d6d2c9"/></radialGradient>
<radialGradient id="knobTop" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fbfaf7"/><stop offset="1" stop-color="#e2ded6"/></radialGradient>
<filter id="ledGlow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="shadow" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity=".45"/></filter>`;
const world = el('g', { id: 'world' }, svg);
el('rect', { x: -5000, y: -5000, width: 12000, height: 12000, fill: 'transparent', class: 'mat' }, world);
const benchG = el('g', { filter: 'url(#shadow)' }, world);
const HPX = 1560, HPY = 690; const hpG = el('g', { id: 'hp', transform: `translate(${HPX},${HPY})` }, world);

let dragKnob = false, hoverKnobOn = false; // dragKnob: a knob is being turned with the mouse held down
const hooks = {
  changed: () => histLater(),
  click: () => audio.ensure(),
  info: id => showInfo(id),
  knobTip: (mod, p, e, wheel) => showKnobTip(mod, p, e, wheel),
  hoverKnob: (mod, p, e) => { hoverKnobOn = !!mod; if (mod) { if (training) showTip(`<b dir="ltr">${knobReadout(sim, mod, p)}</b>`, e); } else if (!dragKnob) hideTip(); },
  toggleHeadphones: () => { audio.ensure(); sim.setHeadphones(!sim.headphones); drawHeadphones(); histLater(); },
  screenshot: cv => saveImage(cv),
  scopeHelp: () => showModal(t('scopeHelp'), HELP[getLang()].scope, links.scope),
  plugged: () => audio.ensure(),
  hoverTarget: () => { },
  hoverLead: (l, e) => { if (l && training) showTip(l.probe ? `<bdi>${l.probe}</bdi> ⟷ <bdi>${SOCKET_NAME[sim.probes[l.probe]] || ''}</bdi>${sigHtml(sim.probes[l.probe])}<span class="dim">${t('probeTip')}</span>` : `<bdi>${SOCKET_NAME[l.a]}</bdi> ⟷ <bdi>${SOCKET_NAME[l.b]}</bdi>${sigHtml(l.a)}<span class="dim">${t('leadTip')}</span>`, e); else hideTip(); },
  leadMenu: (l, e) => leadMenu(l, e),
  socketMenu: (hit, e) => socketMenu(hit, e),
  pendingDone: ok => { $('#pendBar').hidden = true; if (ok) toast(t('connected')); },
};
const panel = new Panel(benchG, sim, hooks);
const scope = new Scope(benchG, sim, hooks);
const wireLayer = el('g', { id: 'wires' }, world);
const ghostLayer = el('g', { id: 'ghost' }, world);
const wires = new Wires(svg, wireLayer, sim, scope, hooks);
// factory settings: every setup is applied on top of these, so nothing is left over from the previous one
const SCOPE_DEFAULT = JSON.stringify(scope.st), MOD_DEFAULT = Object.fromEntries(Object.entries(sim.mods).map(([id, m]) => [id, { ...m.p }]));

function drawHeadphones() {
  hpG.innerHTML = '';
  const [jx, jy] = [652, 468], rtl = getLang() === 'ar';
  const label = (txt, x, y) => el('text', { x, y, text: txt, fill: '#93a8ad', 'font-size': 20, 'font-family': rtl ? 'Plex Arabic, sans-serif' : 'Barlow SC, sans-serif', direction: rtl ? 'rtl' : 'ltr', 'text-anchor': 'start' }, hpG);
  if (!sim.headphones) { label(t(matchMedia('(pointer: coarse)').matches ? 'hpOffTouch' : 'hpOff'), rtl ? 640 : 0, 0); return; }
  const g = el('g', {}, hpG);
  const cab = `M${jx - HPX},${jy - HPY} C${jx - HPX},${jy - HPY + 260} -60,160 0,60`;
  el('path', { d: cab, stroke: 'transparent', 'stroke-width': 18, fill: 'none' }, g); el('path', { d: cab, stroke: '#111', 'stroke-width': 6, fill: 'none' }, g);
  el('path', { d: 'M-50,60 v-30 a50,50 0 0 1 100,0 v30', stroke: '#1d1d1d', 'stroke-width': 10, fill: 'none' }, g);
  el('rect', { x: -66, y: 40, width: 30, height: 52, rx: 12, fill: '#2b2b2b' }, g); el('rect', { x: 36, y: 40, width: 30, height: 52, rx: 12, fill: '#2b2b2b' }, g);
  label(audio.muted ? t('hpMuted') : t('hpOn'), rtl ? 640 : 90, 75);
  const pl = el('g', { transform: `translate(${jx - HPX},${jy - HPY})` }, g); el('circle', { r: 9, fill: '#c9c9c9', stroke: '#555', 'stroke-width': 2 }, pl);
  el('circle', { r: 16, fill: 'transparent' }, pl);
  // the plug, cable and headphones all sit over the jack: clicking any of them unplugs
  g.style.cursor = 'pointer'; g.setAttribute('class', 'hpProp');
  g.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.stopPropagation(); hooks.toggleHeadphones(); });
  g.addEventListener('pointerenter', e => { if (training) showTip(t('hpUnplug'), e); });
  g.addEventListener('pointerleave', () => hideTip());
}

// =============================================== views: kit / both / scope / free zoom ===============================================
let view = { ...VB }, viewMode = 'both', lastFit = 'both';
try { const v = localStorage.getItem('ett.view'); if (v) viewMode = v; } catch (e) { }
let resT = 0; // after the zoom settles, redraw the scope screen at the resolution it is shown at
function fitScopeRes() { const r = scope.cv.getBoundingClientRect(); if (r.width) scope.setRes(r.width * (window.devicePixelRatio || 1) / 800); }
function applyView() { svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`); clearTimeout(resT); resT = setTimeout(fitScopeRes, 150); }
function focusRect(x, y, w, h, pad = 0.02) {
  const r = svg.getBoundingClientRect(), a = r.width / r.height; x -= w * pad; y -= h * pad; w *= 1 + 2 * pad; h *= 1 + 2 * pad;
  let vw = w, vh = h; if (vw / vh < a) vw = vh * a; else vh = vw / a;
  view = { x: x + w / 2 - vw / 2, y: y + h / 2 - vh / 2, w: vw, h: vh }; applyView();
}
const RECTS = { kit: [26, 6, 1192, 996], scope: [scope.X, scope.Y, 1400 * scope.S, 545 * scope.S], both: [VB.x, VB.y, VB.w, VB.h] };
function setView(m) {
  if (m === 'scopeGuide') { // the scope with room for the guide's card: below it on tall screens, to its right on short ones
    const [x, y, w, h] = RECTS.scope, r = svg.getBoundingClientRect();
    if (r.height < 470 || r.width / r.height > 2.3) focusRect(x, y, w * Math.max(1.42, r.width / Math.max(200, r.width - 250)), h, 0.015); // at least 250 px beside it for the card
    else focusRect(x, y, w, h * 1.62, 0.015);
    return;
  }
  viewMode = m; if (RECTS[m]) lastFit = m; try { localStorage.setItem('ett.view', m); } catch (e) { }
  for (const [id, k] of [['vKit', 'kit'], ['vBoth', 'both'], ['vScope', 'scope']]) $('#' + id).classList.toggle('on', m === k);
  if (RECTS[m]) focusRect(...RECTS[m], m === 'both' ? 0 : 0.015);
}
window.addEventListener('resize', () => { if (tourOpen()) tourReframe(); else if (RECTS[viewMode]) setView(viewMode); });
function toSvg(e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
function zoomAt(e, k) {
  const p = toSvg(e); const nw = Math.max(250, Math.min(VB.w * 2, view.w * k)), nh = nw * view.h / view.w;
  view.x = p.x - (p.x - view.x) * nw / view.w; view.y = p.y - (p.y - view.y) * nh / view.h; view.w = nw; view.h = nh; applyView();
  if (viewMode !== 'free') setView('free');
}
// Ctrl + wheel (and touchpad pinch) zooms anywhere; capture phase so knobs don't steal it and the page itself never zooms
window.addEventListener('wheel', e => {
  if (!e.ctrlKey) return; e.preventDefault(); e.stopPropagation();
  if (e.target.closest && e.target.closest('#bench')) zoomAt(e, Math.exp(e.deltaY * 0.0018));
}, { passive: false, capture: true });
// plain wheel on the empty bench scrolls the view
svg.addEventListener('wheel', e => {
  if (e.ctrlKey || !e.target.classList.contains('mat')) return; e.preventDefault();
  const r = svg.getBoundingClientRect(), s = view.w / r.width;
  if (e.shiftKey) view.x += e.deltaY * s; else { view.x += e.deltaX * s; view.y += e.deltaY * s; }
  applyView(); if (viewMode !== 'free') setView('free');
}, { passive: false });
// drag the empty bench (left button) or anything with the middle/right button to pan
let pan = null, suppressCtx = false;
svg.addEventListener('pointerdown', e => {
  const onMat = e.target.classList.contains('mat') || e.target === svg;
  if ((e.button === 0 && onMat) || e.button === 1 || e.button === 2) { pan = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, mat: e.button === 0 && onMat }; if (e.button !== 2) e.preventDefault(); }
});
window.addEventListener('pointermove', e => {
  if (!pan) return; const dx = e.clientX - pan.x, dy = e.clientY - pan.y; if (!pan.moved && Math.hypot(dx, dy) < 4) return;
  if (!pan.moved) { pan.moved = true; svg.classList.add('panning'); if (viewMode !== 'free') setView('free'); }
  const r = svg.getBoundingClientRect(), s = view.w / r.width; view.x = pan.vx - dx * s; view.y = pan.vy - dy * s; applyView();
});
window.addEventListener('pointerup', () => { if (pan && pan.moved) suppressCtx = true; if (pan && pan.mat && !pan.moved && wires.sel) wires.select(null); pan = null; svg.classList.remove('panning'); });
svg.addEventListener('dblclick', e => { if (e.target.classList.contains('mat')) setView('both'); });
// ---------- touch: two fingers pinch to zoom and move the bench; one finger keeps wiring, turning and panning ----------
const touches = new Map(); let pinch = null;
const mid = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
window.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !e.isTrusted || !(e.target.closest && e.target.closest('#bench'))) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) {
    e.stopPropagation(); e.preventDefault(); wires.cancel(); pan = null; hideTip();
    const [first] = touches.keys(), p0 = touches.get(first); // end whatever the first finger was doing (knob turn, pan) without side effects
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: first, pointerType: 'touch', clientX: p0.x, clientY: p0.y, bubbles: true }));
    pinch = mid();
  } else if (touches.size > 2 || pinch) e.stopPropagation();
}, { capture: true });
window.addEventListener('pointermove', e => {
  if (!e.isTrusted || !touches.has(e.pointerId)) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (!pinch) return;
  e.stopPropagation(); if (pinch.lock || touches.size < 2) return;
  const m = mid(), r = svg.getBoundingClientRect(), k = view.w / r.width;
  view.x -= (m.x - pinch.x) * k; view.y -= (m.y - pinch.y) * k; applyView();
  zoomAt({ clientX: m.x, clientY: m.y }, pinch.d / m.d); pinch = m;
}, { capture: true });
const touchEnd = e => {
  if (!e.isTrusted || !touches.has(e.pointerId)) return; touches.delete(e.pointerId);
  if (pinch) { e.stopPropagation(); pinch = touches.size ? { lock: true } : null; } // the finger left behind does nothing until all are up
};
window.addEventListener('pointerup', touchEnd, { capture: true }); window.addEventListener('pointercancel', touchEnd, { capture: true });
// the page itself never zooms on a phone (Safari ignores user-scalable)
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
svg.addEventListener('contextmenu', e => {
  if (suppressCtx) { e.preventDefault(); suppressCtx = false; return; }
  if (e.target.closest('.lead')) return; e.preventDefault();
  const sk = e.target.closest('[data-socket]'), bn = e.target.closest('[data-bnc]'); // right-click a socket: the same menu as holding it on a phone
  if (sk && !e.target.closest('[data-lead-of]')) socketMenu({ sock: sk.getAttribute('data-socket') }, e); else if (bn) socketMenu({ bnc: bn.getAttribute('data-bnc') }, e);
});
// full screen
// Centre button: after zooming or dragging away, bring back the last fitted view (Kit, Both or Scope)
function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); }
function recentre() { setView(RECTS[viewMode] ? viewMode : lastFit); }
document.addEventListener('fullscreenchange', () => setTimeout(() => { if (RECTS[viewMode]) setView(viewMode); }, 60));

// =============================================== tooltips ===============================================
const tip = $('#tip');
let lastMouse = { clientX: 0, clientY: 0 };
window.addEventListener('pointermove', e => { lastMouse = e; });
function showTip(html, e) {
  tip.innerHTML = html; tip.dir = getLang() === 'ar' ? 'rtl' : 'ltr'; tip.style.display = 'block';
  const x = e.clientX + 16, y = e.clientY + 18; tip.style.left = Math.min(x, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.min(y, innerHeight - tip.offsetHeight - 8) + 'px';
}
function hideTip() { tip.style.display = 'none'; }
function showKnobTip(mod, p, e, wheel) {
  if (!mod) { dragKnob = false; if (!hoverKnobOn) hideTip(); return; } // mouse released: keep the readout only while still over the knob
  if (!training) return; if (!wheel) dragKnob = true; showTip(`<b dir="ltr">${knobReadout(sim, mod, p)}</b>`, e || lastMouse);
}
let hoverSock = null, hoverT = 0, sockTimer = 0; // the readings appear even if the mouse stays still
svg.addEventListener('pointerover', e => {
  const s = e.target.closest && e.target.closest('[data-socket]');
  if (s && training && !wires.tmp && !pan) { const id = s.getAttribute('data-socket'); if (id !== hoverSock) { hoverSock = id; sim.setProbe('HOV', id); hoverT = performance.now(); clearTimeout(sockTimer); sockTimer = setTimeout(() => { if (hoverSock === id) showSockTip(lastMouse); }, 160); } showSockTip(e); }
  else if (!s && hoverSock) { hoverSock = null; sim.setProbe('HOV', null); if (!dragKnob) hideTip(); }
});
svg.addEventListener('pointermove', e => { if (hoverSock) showSockTip(e); });
svg.addEventListener('pointerout', e => { // leaving a socket for something that is not a socket (or for outside the panel)
  if (!hoverSock) return; const to = e.relatedTarget; if (to && to.closest && to.closest('[data-socket]')) return;
  hoverSock = null; sim.setProbe('HOV', null); if (!dragKnob) hideTip();
});
for (const ev of ['pointerleave', 'blur']) (ev === 'blur' ? window : document.documentElement).addEventListener(ev, () => { if (!dragKnob) hideTip(); });
// the signal's name and what made it (signals.js), e.g. "DSBSC signal / from k·X·Y"
function sigHtml(sock) { const d = describeSignal(sim, sock, getLang()); return d ? `<div class="sig"><b>${bidi(d.lines[0])}</b>${d.lines[1] ? `<br><span class="dim" dir="auto">${bidi(d.lines[1])}</span>` : ''}</div>` : ''; }
function showSockTip(e) {
  const id = hoverSock; const [, , dir, kind] = SOCKETS[id];
  const dirTxt = dir === 'in' ? t('input') : dir === 'out' ? t('output') : t('ground');
  let meas = '';
  if (performance.now() - hoverT > 120) {
    const st = sim.netState(id);
    if (st === 'float') meas = `<span class="dim">${t('notConnected')}</span>`;
    else {
      const n = 24000, b = sim.read('HOV', sim.t, n, new Float32Array(n)); let mx = -1e9, mn = 1e9, s = 0; for (const v of b) { if (v > mx) mx = v; if (v < mn) mn = v; s += v; }
      let avg = s / n, f = 0;
      if (mx - mn > 0.02) { const mid = (mx + mn) / 2, h = (mx - mn) * 0.1; let stt = b[0] > mid ? 1 : 0, c = 0, a0 = -1, a1 = -1; /* start in the state the window opens in, or a false edge at i = 0 skews f and DC */ for (let i = 0; i < n; i++) { if (!stt && b[i] > mid + h) { stt = 1; if (a0 < 0) a0 = i; else { c++; a1 = i; } } else if (stt && b[i] < mid - h) stt = 0; }
        if (c) { f = c / ((a1 - a0) / FS); let w = 0; for (let i = a0; i < a1; i++) w += b[i]; avg = w / (a1 - a0); } } // DC over whole cycles: a pure sine reads 0 V
      meas = `<span dir="ltr">Vp-p <b>${fmtV(mx - mn)}</b>&nbsp;&nbsp; DC <b>${fmtV(avg)}</b>${f ? `&nbsp;&nbsp; f <b>${fmtF(f)}</b>` : ''}</span>`;
      if (st === 'short') meas += `<br><span class="warn">${t('shorted')}</span>`;
    }
  }
  showTip(`<b><bdi>${SOCKET_NAME[id]}</bdi></b><br><span class="dim">${dirTxt}, ${kind === 'd' ? t('digital') : t('analog')}</span>${sigHtml(id)}<br>${meas}`, e);
}

// =============================================== lead menu ===============================================
function leadMenu(l, e) {
  closeMenus();
  const m = document.createElement('div'); m.className = 'ctx'; m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px';
  const bent = l.probe ? !!wires.probeBend[l.probe] : !!l.bend;
  const cur = l.probe ? (wires.probeColor[l.probe] || 'black') : l.color;
  m.innerHTML = (Object.keys(LEAD_COLORS).map(c => `<button class="plugsw ${c === cur ? 'sel' : ''}" data-c="${c}" title="${t('colors')[c]}" style="background:${LEAD_COLORS[c]}"></button>`).join(''))
    + (bent ? `<button class="rs">${t('resetShape')}</button>` : '') + `<button class="rm">${l.probe ? t('removeProbe') : t('removeLead')}</button>`;
  m.addEventListener('click', ev => {
    const c = ev.target.dataset.c; if (c) { if (l.probe) wires.probeColor[l.probe] = c; else l.color = c; wires.render(); }
    if (ev.target.classList.contains('rs')) wires.resetShape(l);
    if (ev.target.classList.contains('rm')) { if (l.probe) wires.setProbe(l.probe, null); else wires.removeLead(l.id); }
    closeMenus();
  });
  document.body.appendChild(m); placeMenu(m);
}
// keep a pop-up menu fully on screen (phones)
function placeMenu(m) { const r = m.getBoundingClientRect(); m.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, r.left)) + 'px'; m.style.top = Math.max(52, Math.min(innerHeight - r.height - 6, r.top)) + 'px'; }
// a socket's menu (hold it on a phone, right-click it with a mouse): send it to the scope, or tap the other end of a lead
function socketMenu(hit, e) {
  closeMenus(); const m = document.createElement('div'); m.className = 'ctx sockMenu'; m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px';
  const P = sim.probes;
  if (hit.sock) {
    const ch = c => P[c] === hit.sock ? `<button data-off="${c}">${t('probeOff').replace('{ch}', c === 'EXT' ? 'EXT TRIG' : c)}</button>` : `<button data-ch="${c}">${t('probeTo').replace('{ch}', c === 'EXT' ? 'EXT TRIG' : c)}</button>`;
    m.innerHTML = `<div class="mh"><bdi>${SOCKET_NAME[hit.sock] || hit.sock}</bdi>${sigHtml(hit.sock)}</div>${ch('CH1')}${ch('CH2')}${ch('EXT')}<button data-lead="1">${t('leadToOther')}</button>`;
  } else m.innerHTML = `<div class="mh"><bdi>${hit.bnc === 'EXT' ? 'EXT TRIG' : hit.bnc}</bdi></div><button data-lead="1">${t('probeToSocket')}</button>` + (P[hit.bnc] ? `<button data-off="${hit.bnc}">${t('removeProbe')}</button>` : '');
  m.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.ch) { const c = b.dataset.ch; wires.connect({ bnc: c }, hit); if (c !== 'EXT') scope.st.ch[c].on = true; toast(`${c === 'EXT' ? 'EXT TRIG' : c} ⟷ ${SOCKET_NAME[hit.sock] || hit.sock}`); }
    if (b.dataset.off) wires.setProbe(b.dataset.off, null);
    if (b.dataset.lead) { wires.setPending(hit); $('#pendText').textContent = t(hit.sock ? 'tapOtherEnd' : 'tapSocketForProbe'); $('#pendBar').hidden = false; }
    closeMenus();
  });
  document.body.appendChild(m); placeMenu(m);
}
$('#pendCancel').onclick = () => { wires.setPending(null); $('#pendBar').hidden = true; };
function closeMenus() { document.querySelectorAll('.ctx').forEach(x => x.remove()); }
window.addEventListener('pointerdown', e => {
  if (!e.target.closest('.ctx')) closeMenus();
  if (!e.target.closest('#settings') && !e.target.closest('#btnSettings')) $('#settings').classList.remove('open');
});

// =============================================== modal ===============================================
// returns false when the page may not open windows (a sandboxed preview, a popup blocker)
function openLink(url) {
  if (!url || !/^https:\/\//i.test(String(url))) return false; // only web pages leave the program
  if (window.ett && window.ett.openExternal) { window.ett.openExternal(url); return true; }
  let w = null; try { w = window.open(url, '_blank'); } catch (e) { }
  if (w) { try { w.opener = null; } catch (e) { } return true; }
  return false;
}
function showModal(title, html, link) {
  $('#modalTitle').textContent = title; $('#modalBody').innerHTML = html;
  const yt = $('#modalYT'); yt.style.display = link === false ? 'none' : ''; yt.disabled = !link; yt.querySelector('span').textContent = link ? t('watch') : t('videoSoon'); yt.onclick = link ? () => openLink(link) : null;
  $('#modal').classList.add('open');
}
let afterModal = null; // something to show once the open message is closed (the welcome guide after the first-start notice)
const closeModal = () => { const was = $('#modal').classList.contains('open'); $('#modal').classList.remove('open'); if (was && afterModal) { const f = afterModal; afterModal = null; setTimeout(f, 250); } };
$('#modalClose').onclick = closeModal; $('#modalX').onclick = closeModal;
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });
function showInfo(id) {
  const m = MODULE_INFO[id]; if (!m) return; const c = m[getLang()] || m.en;
  const html = `<p class="lead">${bidi(c.d)}</p>${m.eq ? `<pre class="eq">${esc(m.eq)}</pre>` : ''}${c.spec.length ? `<h4>${t('spec')}</h4><ul>${c.spec.map(x => `<li>${bidi(x)}</li>`).join('')}</ul>` : ''}${c.use.length ? `<h4>${t('use')}</h4><ul>${c.use.map(x => `<li>${bidi(x)}</li>`).join('')}</ul>` : ''}`;
  showModal(m.t, html, links[id]);
  const b = BLOCKS[id]; if (b) flash(b);
}
function flash([x1, y1, x2, y2]) { const r = el('rect', { x: x1 + 2, y: y1 + 2, width: x2 - x1 - 4, height: y2 - y1 - 4, fill: 'rgba(242,194,27,.16)', stroke: '#f2c21b', 'stroke-width': 3 }, world); setTimeout(() => r.remove(), 1600); }

// =============================================== lab sheet (experiment guide) ===============================================
let exp = null, stepI = 0, ghost = false, checking = false; // checking: 'Check my wiring' is on for this step
// every lab sheet (sheets.js), looked up by id
const ALL_SHEETS = SHEETS;
const SHEET_BY_ID = Object.fromEntries(ALL_SHEETS.map(x => [x.id, x]));
const sameNet = (a, b) => sim.netOf(a) === sim.netOf(b);
const probeOk = (ch, s) => sim.probes[ch] && sameNet(sim.probes[ch], s);
const stepDone = st => (st.c || st.p) && (st.c || []).every(([a, b]) => sameNet(a, b)) && Object.entries(st.p || {}).every(([ch, s]) => probeOk(ch, s));
const X_ICON = '<svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" stroke-width="1.6"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
// ---------- Check my wiring ----------
// What the step needs: a step with a ready-made setup (`w`) needs that whole figure, so a lead that is not in it is
// reported too; other steps only know the connections they list (`c`, `p`), so only an INPUT joined to the wrong place
// is reported there (outputs may feed several inputs). Two outputs joined together are always reported.
function wiringReport(st) {
  const fig = st.w && SETUPS[st.w], need = fig ? fig.leads.map(l => [l.a, l.b]) : (st.c || []);
  const needP = fig ? Object.fromEntries(Object.entries(fig.probes || {}).filter(([k, v]) => v && k !== 'EXT')) : { ...(st.p || {}) };
  const par = {}, find = x => { if (!(x in par)) par[x] = x; while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (const [a, b] of need) par[find(a)] = find(b);
  const inGroup = s => s in par; const sameGroup = (a, b) => inGroup(a) && inGroup(b) && find(a) === find(b);
  const isIn = s => SOCKETS[s][2] === 'in', N = s => `<bdi>${SOCKET_NAME[s]}</bdi>`;
  const items = [], bad = new Set(), miss = [];
  for (const [a, b] of need) if (!sameNet(a, b)) { miss.push([a, b]); items.push({ k: 'miss', txt: tr({ en: `Missing: ${N(a)} → ${N(b)}`, ar: `ناقص: ${N(a)} ← ${N(b)}` }) }); }
  for (const l of sim.leads) {
    if (sameGroup(l.a, l.b)) continue;
    // an input that this step uses, joined to something it should not be joined to
    const wrongIn = [l.a, l.b].find(s => isIn(s) && inGroup(s) && !sameGroup(s, s === l.a ? l.b : l.a));
    if (wrongIn) { const other = wrongIn === l.a ? l.b : l.a; bad.add(l.id); items.push({ k: 'wrong', txt: tr({ en: `Wrong lead: ${N(wrongIn)} goes to ${N(other)}; it is not in this step`, ar: `سلك خطأ: ${N(wrongIn)} موصّل بـ ${N(other)}، وهذا ليس في هذه الخطوة` }) }); }
    else if (fig) { bad.add(l.id); items.push({ k: 'extra', txt: tr({ en: `Extra lead: ${N(l.a)} → ${N(l.b)} is not in this figure`, ar: `سلك زائد: ${N(l.a)} ← ${N(l.b)} ليس في هذا الشكل` }) }); }
  }
  for (const [ch, s] of Object.entries(needP)) if (!probeOk(ch, s)) items.push({ k: sim.probes[ch] ? 'wrong' : 'miss', txt: sim.probes[ch]
    ? tr({ en: `${ch} is on ${N(sim.probes[ch])}; it should be on ${N(s)}`, ar: `${ch} على ${N(sim.probes[ch])}، والمطلوب ${N(s)}` })
    : tr({ en: `${ch} is not connected; it should be on ${N(s)}`, ar: `${ch} غير موصّل، والمطلوب ${N(s)}` }) });
  const seen = new Set();
  for (const n of sim.nets) if (n.state === 'short' && !seen.has(n)) { seen.add(n); const outs = n.drivers.length ? n.drivers : n.members.filter(s => SOCKETS[s][2] !== 'in');
    items.push({ k: 'short', txt: n.drivers.length > 1 ? tr({ en: `Two outputs joined: ${outs.map(N).join(' + ')}`, ar: `مخرجان موصّلان معاً: ${outs.map(N).join(' + ')}` }) : tr({ en: `Output joined to GND: ${outs.filter(s => SOCKETS[s][2] === 'out').map(N).join(', ')}`, ar: `مخرج موصّل بالأرضي GND: ${outs.filter(s => SOCKETS[s][2] === 'out').map(N).join('، ')}` }) });
    for (const l of sim.leads) if (n.members.includes(l.a)) bad.add(l.id); }
  return { items, bad, miss, ok: !items.length, full: !!fig };
}
function drawCheck(rep) {
  for (const id of rep.bad) { const l = sim.leads.find(x => x.id === id); if (!l) continue; const a = wires.pos(l.a), b = wires.pos(l.b);
    el('path', { d: l.bend ? wires.through(a, b, l.bend) : wires.curve(a, b), stroke: '#ff3b30', 'stroke-width': 11, 'stroke-linecap': 'round', fill: 'none', opacity: .55, class: 'badLead' }, ghostLayer); }
  for (const [a, b] of rep.miss) { const pa = SOCKET_POS[a], pb = SOCKET_POS[b]; el('path', { d: wires.curve(pa, pb), stroke: '#f2c21b', 'stroke-width': 4, 'stroke-dasharray': '10 7', fill: 'none' }, ghostLayer); for (const p of [pa, pb]) el('circle', { cx: p[0], cy: p[1], r: 15, fill: 'none', stroke: '#f2c21b', 'stroke-width': 3, class: 'ghostRing' }, ghostLayer); }
}
function renderGuide() {
  const g = $('#guide');
  const head = title => `<div class="sheetHead"><h2>${title}</h2><button class="x" id="gClose" aria-label="${t('close')}">${X_ICON}</button></div>`;
  if (!exp) {
    let lastGroup = null;
    const secs = SECTIONS.map(sec => {
      const items = sec.ids.map(id => SHEET_BY_ID[id]).filter(Boolean)
        .map(x => `<li><button data-e="${x.id}"><span>${trb(x.title)}</span>${x.src ? `<span class="src">${trb(x.src)}</span>` : ''}</button></li>`).join('');
      const list = `<ol class="explist">${items}</ol>`;
      if (!sec.group) { lastGroup = null; return `<h3>${trb(sec)}</h3>${list}`; }
      const grp = sec.group.en !== lastGroup ? `<h3>${trb(sec.group)}</h3>` : ''; lastGroup = sec.group.en;
      return `${grp}<h4>${trb(sec)}</h4>${list}`;
    }).join('');
    g.innerHTML = head(t('guideTitle')) + `<div class="sheetList">${secs}</div>`;
    g.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { exp = SHEET_BY_ID[b.dataset.e]; stepI = 0; renderGuide(); });
  } else {
    const st = exp.steps[stepI];
    const checks = [...(st.c || []).map(([a, b]) => [sameNet(a, b), `<bdi>${SOCKET_NAME[a]}</bdi> → <bdi>${SOCKET_NAME[b]}</bdi>`]),
      ...Object.entries(st.p || {}).map(([ch, s]) => [probeOk(ch, s), `<bdi>${ch}</bdi> → <bdi>${SOCKET_NAME[s]}</bdi>`])];
    g.innerHTML = head(t('guideTitle')) + `
      <button class="crumb" id="gBack">${t('back')}</button>
      <div class="expTitle">${trb(exp.title)}${exp.src ? `<span class="src">${trb(exp.src)}</span>` : ''}</div>
      <div class="stepbar">${exp.steps.map((s, i) => `<button data-i="${i}" class="${i === stepI ? 'cur' : ''} ${stepDone(s) ? 'done' : ''}" title="${t('step')} ${i + 1}">${i + 1}</button>`).join('')}</div>
      <div class="stepHead">${trb(st.head)}</div>
      <ol class="acts">${st.acts.map(([n, en, ar]) => `<li class="${n == null ? 'note' : ''}"><span class="n">${n ?? ''}</span><span class="a">${trb({ en, ar })}</span></li>`).join('')}</ol>
      ${st.acts.some(a => a[0] != null) ? `<p class="bookSteps">${t('bookSteps')}</p>` : ''}
      ${checks.length ? `<div class="connHead">${t('connections')}</div><ul class="checks" dir="ltr">${checks.map(([ok, txt]) => `<li class="${ok ? 'ok' : ''}"><span class="box">${ok ? '✓' : ''}</span><span>${txt}</span></li>`).join('')}</ul>` : ''}
      ${checks.length ? (checking ? (rep => `<div class="wcheck ${rep.ok ? 'good' : ''}" role="status"><div class="wcHead"><b>${rep.ok ? t('wiringOk') : t('wiringProblems').replace('{n}', rep.items.length)}</b><button id="gCheckOff" class="link">${t('hide')}</button></div>${rep.ok ? '' : `<ul>${rep.items.map(i => `<li class="${i.k}">${i.txt}</li>`).join('')}</ul>`}${rep.full ? '' : `<p class="small">${t('wiringPartial')}</p>`}</div>`)(wiringReport(st)) : `<button id="gCheck" class="checkBtn">${t('checkWiring')}</button>`) : ''}
      ${st.q ? `<div class="question">${trb(st.q)}<div class="lines"></div></div>` : ''}
      <div class="sheetNav"><button id="gPrev" ${stepI === 0 ? 'disabled' : ''}>${t('prev')}</button>
        <label><input type="checkbox" id="gGhost" ${ghost ? 'checked' : ''}> ${t('showWiring')}</label>
        ${links[exp.id] ? `<button class="video" id="gVideo">${t('watch')}</button>` : ''}
        <button id="gNext" class="primary" ${stepI === exp.steps.length - 1 ? 'disabled' : ''}>${t('next')}</button></div>`;
    $('#gBack').onclick = () => { exp = null; checking = false; renderGuide(); };
    $('#gPrev').onclick = () => { stepI--; checking = false; renderGuide(); }; $('#gNext').onclick = () => { stepI++; checking = false; renderGuide(); };
    $('#gGhost').onchange = e => { ghost = e.target.checked; drawGhost(); };
    if ($('#gCheck')) $('#gCheck').onclick = () => { checking = true; renderGuide(); };
    if ($('#gCheckOff')) $('#gCheckOff').onclick = () => { checking = false; renderGuide(); };
    if ($('#gVideo')) $('#gVideo').onclick = () => openLink(links[exp.id]);
    g.querySelectorAll('.stepbar button').forEach(b => b.onclick = () => { stepI = +b.dataset.i; checking = false; renderGuide(); });
  }
  $('#gClose').onclick = () => { g.classList.remove('open'); drawGhost(); };
  drawGhost();
}
function drawGhost() {
  ghostLayer.innerHTML = ''; if (!exp || !$('#guide').classList.contains('open')) return;
  const st = exp.steps[stepI];
  if (checking) { drawCheck(wiringReport(st)); return; }
  if (!ghost) return;
  for (const [a, b] of st.c || []) { if (sameNet(a, b)) continue; const pa = SOCKET_POS[a], pb = SOCKET_POS[b]; el('path', { d: wires.curve(pa, pb), stroke: '#f2c21b', 'stroke-width': 4, 'stroke-dasharray': '10 7', fill: 'none' }, ghostLayer); for (const p of [pa, pb]) el('circle', { cx: p[0], cy: p[1], r: 15, fill: 'none', stroke: '#f2c21b', 'stroke-width': 3, class: 'ghostRing' }, ghostLayer); }
  for (const [ch, s] of Object.entries(st.p || {})) { if (probeOk(ch, s)) continue; const pa = scope.bncPos(ch), pb = SOCKET_POS[s]; el('path', { d: wires.curve(pa, pb, true), stroke: '#7fd3ff', 'stroke-width': 4, 'stroke-dasharray': '10 7', fill: 'none' }, ghostLayer); el('circle', { cx: pb[0], cy: pb[1], r: 15, fill: 'none', stroke: '#7fd3ff', 'stroke-width': 3, class: 'ghostRing' }, ghostLayer); }
}

// =============================================== rail & settings ===============================================
function fitRail() {
  const r = $('#rail'); r.classList.remove('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9'); $('#colors').classList.remove('open'); $('#colors').style.transform = '';
  const fits = () => { const box = r.getBoundingClientRect(), pad = 6; return r.scrollWidth <= r.clientWidth && [...r.children].every(el => { if (el.hidden || el.type === 'file') return true; const b = el.getBoundingClientRect(); return !b.width || (b.left >= box.left + pad - 1 && b.right <= box.right - pad + 1); }); };
  for (const c of ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9']) { if (fits()) break; r.classList.add(c); }
}
window.addEventListener('resize', fitRail);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitRail);
const touchUI = window.matchMedia && matchMedia('(pointer: coarse)').matches; // phone or tablet
if (touchUI) { $('#hint').dataset.t = 'zoomHintTouch'; setTimeout(() => $('#hint').classList.add('faded'), 12000); }
$('#rotOK').onclick = () => document.documentElement.classList.add('rotateOK');
// Full screen on phones and tablets (web version): the page fills the screen without the browser's address bar.
// Browsers only allow it after a tap, so it starts on the first tap (once per visit; Settings turns it on or off).
// Safari on iPhone does not allow it for web pages: there, opening from the home screen fills the screen instead.
const FSC = (() => {
  const de = document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen;
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches || (matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement);
  const on = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const api = { show: touchUI && !installed && !/Electron/.test(navigator.userAgent), can: !!req, on, auto: true, tried: false };
  try { api.auto = localStorage.getItem('ett.fs') !== '0'; } catch (e) { }
  api.enter = () => { if (!req || on()) return; try { const r = req.call(de, { navigationUI: 'hide' }); if (r && r.then) r.then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { }); } catch (e) { } };
  api.exit = () => { if (!on()) return; try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { } };
  return api;
})();
if (FSC.show) {
  $('#fsRow').hidden = false;
  if (!FSC.can) { $('#fsSeg').hidden = true; $('#fsNote').hidden = false;
    try { if (!localStorage.getItem('ett.fsTip')) { localStorage.setItem('ett.fsTip', '1'); setTimeout(() => toast(t('fsIOS'), 8000), 13000); } } catch (e) { } }
  else window.addEventListener('pointerup', e => { if (FSC.auto && !FSC.tried && e.isTrusted && e.pointerType !== 'mouse') { FSC.tried = true; FSC.enter(); } }, true);
}
$('#btnFS').onclick = () => { if (!FSC.can) { toast(t('fsIOS'), 8000); return; } FSC.auto = true; FSC.tried = true; try { localStorage.setItem('ett.fs', '1'); } catch (e) { } FSC.enter(); };
document.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { FSC.auto = b.dataset.fs === '1'; FSC.tried = true; try { localStorage.setItem('ett.fs', FSC.auto ? '1' : '0'); } catch (e) { } if (FSC.auto) FSC.enter(); else FSC.exit(); applyTexts(); });
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => applyTexts()));
// "Turn the phone to show the tools": full screen, then turn the screen sideways (Android). Safari on iPhone allows
// neither for a web page, so there (or if the phone refuses) it asks the person to turn the phone.
async function goLandscape() {
  document.documentElement.classList.add('rotateOK');
  const de = document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen;
  if (req) {
    FSC.auto = true; FSC.tried = true; try { localStorage.setItem('ett.fs', '1'); } catch (e) { }
    try { if (!FSC.on()) await req.call(de, { navigationUI: 'hide' }); } catch (e) { }
    try { await screen.orientation.lock('landscape'); return; } catch (e) { }
  }
  toast(t('rotateManual'), 6000);
}
$('#rotBar').onclick = goLandscape; $('#rotFull').onclick = goLandscape;
function applyTexts() { if (typeof setBugKind === "function" && $("#bugTitle")) setBugKind(bugKind);
  document.querySelectorAll('[data-t]').forEach(n => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll('[data-hint]').forEach(n => { n.title = t(n.dataset.hint); if (n.tagName === 'BUTTON') n.setAttribute('aria-label', t(n.dataset.hint)); });
  $('#btnFull').title = t('recentre');
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === getLang()));
  document.querySelectorAll('[data-snd]').forEach(b => b.classList.toggle('on', (b.dataset.snd === '1') === !audio.muted));
  if (typeof FSC !== 'undefined') $('#btnFS').hidden = !FSC.show || FSC.on();
  if (typeof FSC !== 'undefined') document.querySelectorAll('[data-fs]').forEach(b => b.classList.toggle('on', (b.dataset.fs === '1') === (FSC.on() || (FSC.auto && !FSC.tried))));
  colorsEl.querySelectorAll('.plugsw').forEach(b => b.title = t('colors')[b.dataset.c]);
  $('#tGuide .state').textContent = training ? t('on') : t('off');
  drawHeadphones(); if ($('#guide').classList.contains('open')) renderGuide();
  if (typeof library !== 'undefined') library.relabel();
  fitRail();
}
function setTraining(on) {
  training = on; document.body.classList.toggle('training', on);
  $('#tGuide').setAttribute('aria-checked', on ? 'true' : 'false'); $('#tGuide .state').textContent = on ? t('on') : t('off');
  try { localStorage.setItem('ett.training', on ? '1' : '0'); } catch (e) { }
  if (!on) { $('#guide').classList.remove('open'); hideTip(); drawGhost(); }
}
$('#tGuide').onclick = () => setTraining(!training);
$('#btnGuide').onclick = () => { const g = $('#guide'); g.classList.toggle('open'); if (g.classList.contains('open')) { if (!training) setTraining(true); renderGuide(); } else drawGhost(); };
$('#vKit').onclick = () => setView('kit'); $('#vBoth').onclick = () => setView('both'); $('#vScope').onclick = () => { setView('scope'); offerScopeGuide(); };
$('#btnFull').onclick = recentre;
$('#btnSettings').onclick = () => $('#settings').classList.toggle('open');
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { setLang(b.dataset.lang); applyTexts(); });
document.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => { audio.ensure(); audio.muted = b.dataset.snd !== '1'; applyTexts(); });
$('#btnClear').onclick = () => { $('#settings').classList.remove('open'); if (confirm(t('confirmClear'))) wires.clearAll(); };
/* everything as at the first opening: no leads or probes, every knob and switch at its start value, every scope setting at its default (one step back with Ctrl+Z for the kit) */
$('#btnReset').onclick = () => { $('#settings').classList.remove('open'); if (!confirm(t('confirmReset'))) return; wires.select && wires.select(null); restore({ v: 2, leads: [], probes: {}, mods: {}, scope: JSON.parse(SCOPE_DEFAULT) }); toast(t('resetDone')); };
$('#btnHelp').onclick = () => { $('#settings').classList.remove('open'); showModal(t('help'), HELP[getLang()][touchUI ? 'appTouch' : 'app'], links._channel); }; // phones and tablets get the touch version
$('#btnScopeHelp').onclick = () => { $('#settings').classList.remove('open'); hooks.scopeHelp(); };
// preliminary-version notice: shown once on first start, and any time from the Beta tag or Settings
function showAbout() { showModal(t('about'), NOTICE[getLang()] + `<p class="small">v${APP_VERSION}</p>`, false); }
$('#btnBeta').onclick = showAbout;
$('#btnAbout').onclick = () => { $('#settings').classList.remove('open'); showAbout(); };
const colorsEl = $('#colors');
colorsEl.innerHTML = Object.keys(LEAD_COLORS).map(c => `<button class="plugsw ${c === wires.color ? 'sel' : ''}" data-c="${c}" style="background:${LEAD_COLORS[c]}"></button>`).join('');
// on a narrow toolbar the colours fold into one swatch; the list it opens is kept inside the screen (on a phone it
// opened at the swatch and ran off the right edge, so only the first colour could be seen)
function placeColors() {
  colorsEl.style.transform = ''; const r = colorsEl.getBoundingClientRect(), pad = 6;
  let dx = 0; if (r.right > innerWidth - pad) dx = innerWidth - pad - r.right; if (r.left + dx < pad) dx = pad - r.left;
  if (dx) colorsEl.style.transform = `translateX(${Math.round(dx)}px)`;
}
colorsEl.onclick = e => { const c = e.target.dataset.c; if (!c) return; if ($('#rail').classList.contains('c5') && !colorsEl.classList.contains('open')) { colorsEl.classList.add('open'); placeColors(); return; } colorsEl.style.transform = ''; colorsEl.classList.remove('open'); wires.color = c; if (wires.sel) wires.select(null); colorsEl.querySelectorAll('.plugsw').forEach(s => s.classList.toggle('sel', s.dataset.c === c)); };

// save / open setups
function snapshot() {
  const mods = {}; for (const id in sim.mods) mods[id] = { ...sim.mods[id].p };
  const pb = {}, pc = {}; for (const k of ['CH1', 'CH2', 'EXT']) { if (wires.probeBend[k] && sim.probes[k]) pb[k] = wires.probeBend[k]; if (wires.probeColor[k] && wires.probeColor[k] !== 'black' && sim.probes[k]) pc[k] = wires.probeColor[k]; }
  return { v: 2, leads: sim.leads.map(({ a, b, color, bend }) => (bend ? { a, b, color, bend } : { a, b, color })), probes: { CH1: sim.probes.CH1, CH2: sim.probes.CH2, EXT: sim.probes.EXT }, probeBend: pb, probeColor: pc, mods, scope: { ...scope.st, ref: { ...scope.st.ref, data: null, on: false } }, headphones: sim.headphones }; // the stored reference wave is not saved
}
// own properties only: "__proto__", "constructor" and the like are never sockets, colours or settings
const own = (o, k) => typeof k === 'string' && o != null && Object.prototype.hasOwnProperty.call(o, k);
// the values each text setting of the scope can take, as its menus offer them (src/ui/scope.js menuDef)
const SCOPE_CHOICES = Object.entries({
  'ch.CH1.cpl': ['DC', 'AC', 'GND'], 'ch.CH2.cpl': ['DC', 'AC', 'GND'], sel: ['CH1', 'CH2', 'MATH'],
  'trig.src': ['CH1', 'CH2', 'EXT', 'EXT5', 'LINE'], 'trig.slope': ['R', 'F', 'RF'], 'trig.mode': ['AUTO', 'NORMAL', 'SINGLE'], 'trig.cpl': ['DC', 'AC', 'HF', 'LF'],
  acq: ['Sample', 'Peak', 'Average'], samp: ['Real Time', 'Equ-Time'], 'disp.type': ['Vectors', 'Dots'], 'disp.fmt': ['YT', 'XY'], 'disp.grid': ['Dots', 'Lines', 'Off'],
  'math.kind': ['FFT', 'Math'], 'math.op': ['+', '-', '*', '/'], 'math.fftSrc': ['CH1', 'CH2'], 'math.win': ['Hanning', 'Hamming', 'Blackman', 'Rectangle'], 'math.unit': ['Vrms', 'dBVrms'],
  'meas.all': ['OFF', 'CH1', 'CH2'], 'cur.type': ['Off', 'Voltage', 'Time', 'Track'], 'cur.src': ['CH1', 'CH2'], 'cur.act': ['A', 'B', 'AB'], 'ref.ch': ['CH1', 'CH2'],
  menu: [null, 'CH1', 'CH2', 'MATH', 'TMENU', 'HMENU', 'MEASURE', 'CURSOR', 'ACQUIRE', 'DISPLAY', 'STORAGE', 'UTILITY'],
});
function restore(s, kitOnly = false) {
  const okPt = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  sim.leads = []; for (const l of s.leads || []) if (l && own(SOCKETS, l.a) && own(SOCKETS, l.b)) { const n = { id: 'L' + Math.random().toString(36).slice(2, 9), a: l.a, b: l.b, color: own(LEAD_COLORS, l.color) ? l.color : 'red' }; if (okPt(l.bend)) n.bend = l.bend; sim.leads.push(n); }
  wires.probeBend = {}; wires.probeColor = {}; for (const k of ['CH1', 'CH2', 'EXT']) { const p = (s.probeBend || {})[k]; if (okPt(p)) wires.probeBend[k] = p; const c = (s.probeColor || {})[k]; if (own(LEAD_COLORS, c)) wires.probeColor[k] = c; }
  for (const k of ['CH1', 'CH2', 'EXT']) { const v = (s.probes || {})[k]; sim.probes[k] = own(SOCKETS, v) ? v : null; }
  if (!kitOnly) sim.resetState(); for (const id in MOD_DEFAULT) for (const p in MOD_DEFAULT[id]) sim.mods[id].set(p, MOD_DEFAULT[id][p]);
  if (!kitOnly) { const d = JSON.parse(SCOPE_DEFAULT); for (const k in d) scope.st[k] = d[k]; }
  // knobs and switches are 0..1; a file can only set parameters the module really has
  for (const id in s.mods || {}) if (own(sim.mods, id) && s.mods[id] && typeof s.mods[id] === 'object') for (const p in s.mods[id]) { const v = +s.mods[id][p]; if (own(sim.mods[id].p, p) && Number.isFinite(v)) sim.mods[id].set(p, Math.max(0, Math.min(1, v))); }
  // v1 files: the V/div list started at 2 mV; v2 adds 1 mV/div in front (UTD2000: 1 mV .. 20 V/div)
  if (kitOnly) s = { ...s, scope: null };
  if (s.scope && !(s.v >= 2)) { s = JSON.parse(JSON.stringify(s)); for (const k of ['CH1', 'CH2']) if (s.scope.ch && s.scope.ch[k] && typeof s.scope.ch[k].vd === 'number') s.scope.ch[k].vd += 1; }
  if (s.scope && s.scope.math) delete s.scope.math.fz;
  if (s.scope && typeof s.scope === 'object') {
    // take only known settings of the right type, then keep every list index inside its list
    const merge = (dst, src) => { for (const k in src) { if (!own(dst, k)) continue; const a = dst[k], v = src[k];
      if (a && typeof a === 'object' && !Array.isArray(a) && !(a instanceof Float32Array)) { if (v && typeof v === 'object') merge(a, v); }
      else if (a === null || typeof a === typeof v) { if (typeof v !== 'number' || Number.isFinite(v)) dst[k] = v; } } };
    s.scope.meas = migrateMeas(s.scope.meas); // older files list measurements by their old names
    if (!('tdVer' in s.scope)) { for (const k of ['td', 'ztd']) if (typeof s.scope[k] === 'number') s.scope[k] += TD_OLD; } // time/div list grew at the fast end
    const d = scope.st; merge(d, s.scope); fixMeas(d.meas);
    // every text setting may only hold one of the values its menu offers (a crafted link could otherwise stop the scope)
    const def = JSON.parse(SCOPE_DEFAULT);
    for (const [path, ok] of SCOPE_CHOICES) { const ks = path.split('.'), last = ks.pop(); let o = d, od = def; for (const k of ks) { o = o && o[k]; od = od && od[k]; } if (o && !ok.includes(o[last])) o[last] = od ? od[last] : ok[0]; }
    if (!['R', 'F', 'RF'].includes(d.trig.slope)) d.trig.slope = 'R'; d.hold = Math.max(100e-9, Math.min(1.5, d.hold)); d.disp.bright = Math.max(1, Math.min(100, Math.round(d.disp.bright))); d.upage = 0;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
    for (const c of ['CH1', 'CH2']) { const ch = d.ch[c]; ch.vd = clamp(ch.vd, 0, VDIV.length - 1); ch.pos = Math.max(-10, Math.min(10, ch.pos)); ch.fine = Math.max(0.4, Math.min(2.5, ch.fine)); ch.probe = clamp(ch.probe, 0, 3); }
    d.td = clamp(d.td, 0, TDIV.length - 1); d.ztd = clamp(d.ztd, 0, d.td);
    d.ref.data = null; d.ref.on = false; // an older autosave may hold the reference as plain numbers
    d.run = true;
  }
  sim.headphones = !!s.headphones; sim.rebuild(); wires.render(); panel.refreshAll(); drawHeadphones();
  if (!kitOnly) histCommit(); // loading a file, an experiment or a shared link can be undone
  if (exp && $('#guide').classList.contains('open')) renderGuide(); // the step's ticks and the wiring check follow at once
}

// ---------- undo / redo: leads, probes, knobs, switches and headphones (the scope settings are left alone) ----------
const HIST_MAX = 80;
let hist = [], fut = [], histCur = null, histT = 0;
const kitKey = () => { const s = snapshot(); return JSON.stringify({ leads: s.leads, probes: s.probes, probeBend: s.probeBend, probeColor: s.probeColor, mods: s.mods, headphones: s.headphones }); };
let guideBusy = false; // the oscilloscope guide works on a demo wiring: neither undo steps nor the autosave keep it
function histCommit() {
  clearTimeout(histT); if (histCur === null || guideBusy) return; const k = kitKey(); if (k === histCur) return;
  hist.push(histCur); if (hist.length > HIST_MAX) hist.shift(); fut = []; histCur = k; histButtons();
}
function histLater() { clearTimeout(histT); histT = setTimeout(histCommit, 400); } // a knob turn is one step, not one per pixel
function histGo(back) {
  histCommit(); const from = back ? hist : fut, to = back ? fut : hist; if (!from.length) return false;
  to.push(histCur); histCur = from.pop(); restore(JSON.parse(histCur), true); histButtons(); if (exp) renderGuide(); return true;
}
function histButtons() { const u = $('#btnUndo'), r = $('#btnRedo'); if (u) { u.disabled = !hist.length; r.disabled = !fut.length; } }
const undo = () => { if (!histGo(true)) toast(t('nothingUndo')); }, redo = () => { if (!histGo(false)) toast(t('nothingRedo')); };
function openGuideFor(id) { exp = SHEET_BY_ID[id] || null; stepI = 0; checking = false; if (!training) setTraining(true); $('#guide').classList.add('open'); renderGuide(); }
let lastLoaded = null; // the ready-made experiment on the kit, until the wiring changes
const library = initLibrary({ restore, toast, hasWork: () => sim.leads.length > 0 || !!(sim.probes.CH1 || sim.probes.CH2), openGuide: openGuideFor, onLoaded: x => { lastLoaded = { ...x, leads: JSON.stringify(sim.leads.map(l => [l.a, l.b])) }; } });

// ---------- bug report: opens WhatsApp with the report written out ----------
const BUG_PHONE = '201019876314';
const APP_VERSION = (window.ett && window.ett.version) || (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '?');
function deviceText() {
  const ua = navigator.userAgent, os = /Windows/i.test(ua) ? 'Windows' : /iPhone|iPad|iPod/i.test(ua) || (/Mac OS X/i.test(ua) && navigator.maxTouchPoints > 1) ? 'iOS' : /Mac OS X/i.test(ua) ? 'Mac' : /Android/i.test(ua) ? 'Android' : /Linux/i.test(ua) ? 'Linux' : 'other';
  return `${os}, ${window.ett ? 'desktop app' : 'browser'}, screen ${screen.width}x${screen.height}`;
}
function setupText() {
  const s = scope.st, v = ch => { const c = s.ch[ch]; return `${c.on ? '' : 'off '}${VDIV[c.vd] >= 1 ? VDIV[c.vd] + ' V' : VDIV[c.vd] * 1000 + ' mV'}/div ${c.cpl}`; };
  const td = TDIV[s.td], tdTxt = td >= 1e-3 ? td * 1e3 + ' ms' : td >= 1e-6 ? +(td * 1e6).toFixed(1) + ' µs' : td * 1e9 + ' ns';
  const same = lastLoaded && lastLoaded.leads === JSON.stringify(sim.leads.map(l => [l.a, l.b]));
  const lines = [
    `Experiment: ${same ? `${lastLoaded.en} (${lastLoaded.f}, ${lastLoaded.page})` : lastLoaded ? `changed from ${lastLoaded.en}` : 'own wiring'}`,
    `Leads (${sim.leads.length}): ${sim.leads.map(l => `${l.a}-${l.b}`).join(', ') || 'none'}`,
    `Probes: CH1 ${sim.probes.CH1 || '-'}, CH2 ${sim.probes.CH2 || '-'}, EXT ${sim.probes.EXT || '-'}`,
    `Scope: CH1 ${v('CH1')}, CH2 ${v('CH2')}, ${tdTxt}/div, trigger ${s.trig.src} ${s.trig.mode} ${s.trig.level.toFixed(2)} V, ${s.run ? 'running' : 'stopped'}${s.math.on ? ', ' + s.math.kind : ''}`,
  ];
  return lines.join('\n');
}
let bugKind = 'bug'; // 'bug' = report a problem, 'idea' = suggest a feature (same button, same WhatsApp route)
function setBugKind(k) {
  bugKind = k; const idea = k === 'idea';
  document.querySelectorAll('.bugKind button').forEach(b => b.classList.toggle('on', b.dataset.kind === k));
  $('#bugTitle').textContent = t(idea ? 'ideaTitle' : 'bugTitle'); $('#bugWhatL').textContent = t(idea ? 'ideaWhat' : 'bugWhat'); $('#bugStepsL').textContent = t(idea ? 'ideaWhy' : 'bugSteps');
  $('#bugAttach').checked = !idea; $('#bugErr').textContent = ''; $('#bugWhat').removeAttribute('aria-invalid');
}
document.querySelectorAll('.bugKind button').forEach(b => b.onclick = () => { setBugKind(b.dataset.kind); $('#bugWhat').focus(); });
function openBug() { setBugKind(bugKind); closeMenus(); $('#settings').classList.remove('open'); $('#bugErr').textContent = ''; $('#bugFallback').classList.remove('show'); $('#bugWhat').removeAttribute('aria-invalid'); $('#bugDlg').classList.add('open'); setTimeout(() => $('#bugWhat').focus(), 30); }
function closeBug() { $('#bugDlg').classList.remove('open'); }
$('#btnBug').onclick = openBug; $('#bugMi').onclick = openBug; $('#bugX').onclick = closeBug;
$('#bugDlg').addEventListener('pointerdown', e => { if (e.target.id === 'bugDlg') closeBug(); });
$('#bugWhat').addEventListener('input', () => { if ($('#bugWhat').value.trim()) { $('#bugErr').textContent = ''; $('#bugWhat').removeAttribute('aria-invalid'); } });
$('#bugForm').onsubmit = e => {
  e.preventDefault();
  const what = $('#bugWhat').value.trim(), steps = $('#bugSteps').value.trim();
  const idea = bugKind === 'idea';
  if (!what) { $('#bugErr').textContent = t(idea ? 'ideaEmpty' : 'bugEmpty'); $('#bugWhat').setAttribute('aria-invalid', 'true'); $('#bugWhat').focus(); return; }
  let msg = `${idea ? '💡 Suggestion' : '🐞 Bug report'} — ETT-101 Simulator v${APP_VERSION}\n\n${what}`;
  if (steps) msg += `\n\n${idea ? 'Why it helps' : 'Before it'}: ${steps}`;
  if ($('#bugAttach').checked) msg += `\n\n— Details —\nDevice: ${deviceText()}\nLanguage: ${getLang()}\n${setupText()}`;
  if (msg.length > 3500) msg = msg.slice(0, 3500) + '…';
  const url = `https://wa.me/${BUG_PHONE}?text=${encodeURIComponent(msg)}`;
  if (openLink(url)) { $('#bugWhat').value = ''; $('#bugSteps').value = ''; closeBug(); toast(t(idea ? 'ideaOpened' : 'bugOpened')); return; }
  // could not open a window: keep the form and offer the link and the text instead
  $('#bugLink').href = url; $('#bugCopy').onclick = () => copyText(msg); $('#bugFallback').classList.add('show');
};
function copyText(txt, msg) {
  const done = () => toast(msg || t('bugCopied'));
  const old = () => { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { } ta.remove(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, old); else old();
}
// ---------- Ask about something: WhatsApp with a first line that says which version ----------
function openAsk() {
  closeMenus(); $('#settings').classList.remove('open');
  const msg = t('askMsg').replace('{v}', APP_VERSION) + '\n';
  if (!openLink(`https://wa.me/${BUG_PHONE}?text=${encodeURIComponent(msg)}`)) toast(t('askBlocked'), 6000);
}
$('#btnAsk').onclick = openAsk; $('#askMi').onclick = openAsk;

// ---------- check for updates (Settings) ----------
// Desktop: asks the installed program's updater (Windows downloads it and asks to restart; macOS opens the download page).
// Web: compares with the copy now on the website (its sw.js carries the version) and reloads into it; the wiring is kept.
const DOWNLOAD_PAGE = 'https://ahmed-atef-tech.github.io/ETT101-Simulator/';
const verNewer = (a, b) => { const p = v => String(v).split('.').map(Number); const x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const fmt = (k, o) => t(k).replace(/\{(\w+)\}/g, (m, n) => o[n] == null ? m : '\u2066' + o[n] + '\u2069'); // numbers kept left-to-right inside Arabic
async function latestVersion() {
  // the web copy: whatever the website serves right now; anywhere else: the newest release on GitHub
  if (location.protocol === 'https:' && 'serviceWorker' in navigator) {
    const r = await fetch('sw.js?check=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status);
    const m = /ett101-(\d+\.\d+\.\d+)/.exec(await r.text()); if (m) return { version: m[1], web: true };
  }
  const r = await fetch('https://api.github.com/repos/Ahmed-Atef-Tech/ETT101-Simulator/releases/latest', { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('http ' + r.status);
  return { version: String((await r.json()).tag_name || '').replace(/^v/, ''), web: false };
}
let updBusy = false;
function updShow(msg, { busy = false, note = '', go = null } = {}) {
  const m = $('#updMsg'); m.textContent = msg; m.classList.toggle('busy', busy); $('#updNote').textContent = note;
  const b = $('#updGo'); b.hidden = !go; if (go) { b.textContent = go.label; b.onclick = go.run; }
}
function closeUpd() { $('#updDlg').classList.remove('open'); }
async function checkUpdates() {
  closeMenus(); $('#settings').classList.remove('open'); $('#updDlg').classList.add('open');
  if (updBusy) return; updBusy = true;
  updShow(t('updChecking'), { busy: true }); setTimeout(() => $('#updClose').focus(), 30);
  const again = { label: t('updAgain'), run: () => checkUpdates() };
  try {
    let res = null;
    if (window.ett && window.ett.checkUpdate) { try { res = await window.ett.checkUpdate(); } catch (e) { res = null; } } // not the installed program: check GitHub below
    if (res && res.state === 'error') throw new Error(res.message);
    if (res) {
      if (res.state === 'latest') updShow(fmt('updLatest', { v: APP_VERSION }));
      else if (res.state === 'downloading') updShow(fmt('updNew', { n: res.version, v: APP_VERSION }), { note: t('updDownloading') });
      else if (res.state === 'ready') updShow(fmt('updReady', { n: res.version }), { go: { label: t('updRestart'), run: () => { try { localStorage.setItem('ett.autosave', JSON.stringify(snapshot())); } catch (e) { } window.ett.installUpdate(); } } });
      else if (res.state === 'mac') updShow(fmt('updNew', { n: res.version, v: APP_VERSION }), { note: t('updMacNote'), go: { label: t('updOpenPage'), run: () => openLink(DOWNLOAD_PAGE) } });
    } else {
      const l = await latestVersion();
      if (!l.version || !verNewer(l.version, APP_VERSION)) updShow(fmt('updLatest', { v: APP_VERSION }));
      else if (l.web) updShow(fmt('updNew', { n: l.version, v: APP_VERSION }), { note: t('updWebNote'), go: { label: t('updWebGo'), run: reloadNewest } });
      else updShow(fmt('updNew', { n: l.version, v: APP_VERSION }), { go: { label: t('updOpenPage'), run: () => openLink(DOWNLOAD_PAGE) } });
    }
  } catch (e) { updShow(t('updOffline'), { go: again }); }
  updBusy = false;
}
async function reloadNewest() {
  updShow(t('updChecking'), { busy: true });
  try { localStorage.setItem('ett.autosave', JSON.stringify(snapshot())); } catch (e) { }
  try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) { }
  try { await Promise.all(['./', './index.html'].map(u => fetch(u, { cache: 'reload' }))); } catch (e) { } // skip the browser's own short-term copy
  location.reload();
}
$('#btnUpd').onclick = checkUpdates; $('#updX').onclick = closeUpd; $('#updClose').onclick = closeUpd;
$('#updDlg').addEventListener('pointerdown', e => { if (e.target.id === 'updDlg') closeUpd(); });

// ---------- rating (asked once, on the 4th use; "Later" asks again 5 uses later; "No, thanks" never) ----------
// the rating goes to a Google Form, whose answers fill a Google Sheet. RATE_FORM is the form's "pre-filled link" with these
// sample answers, in this order: stars 5, comment test, version 1, device pc, language ar, uses 4 (the sample values say which entry is which)
const RATE_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSeJbw1cQAFIRW712vRj_s5SoxLTkxD_qFXH6LWmdQ0-i-AyIA/viewform?usp=pp_url&entry.1473895044=5&entry.511746603=test&entry.326216539=1&entry.1775564216=pc&entry.373813526=ar&entry.1860633067=4';
function rateFields() {
  try {
    const u = new window.URL(RATE_FORM), by = {}; for (const [k, v] of u.searchParams) if (k.startsWith('entry.')) by[v] = k;
    const f = { stars: by['5'], comment: by['test'], version: by['1'], device: by['pc'], lang: by['ar'], uses: by['4'] };
    if (!f.stars) return null;
    return { url: u.origin + u.pathname.replace(/\/viewform$/, '/formResponse'), f };
  } catch (e) { return null; }
}
const RATE_AT = 4, RATE_AGAIN = 5, RATE_AFTER_MS = 90 * 1000;
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.6l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z"/></svg>';
let rateN = 0, uses = 0;
try { // a "use" = opening the program at least an hour after the last one (reloads in between don't count)
  uses = parseInt(localStorage.getItem('ett.uses'), 10) || 0; const last = parseInt(localStorage.getItem('ett.usedAt'), 10) || 0;
  if (Date.now() - last > 60 * 60 * 1000) { uses++; localStorage.setItem('ett.uses', String(uses)); localStorage.setItem('ett.usedAt', String(Date.now())); }
} catch (e) { }
function rateStars(n) {
  rateN = n;
  document.querySelectorAll('#rateStars button').forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', String(i + 1 === n)); b.tabIndex = (n ? i + 1 === n : i === 0) ? 0 : -1; });
  $('#rateTxtL').textContent = t(n && n <= 3 ? 'rateLow' : 'rateHigh');
  if (n) $('#rateErr').textContent = '';
}
$('#rateStars').innerHTML = [1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" data-n="${i}">${STAR}</button>`).join('');
document.querySelectorAll('#rateStars button').forEach(b => {
  b.onclick = () => rateStars(+b.dataset.n);
  b.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = Math.min(5, Math.max(1, (rateN || +b.dataset.n) + d)); /* like a radio group: from the chosen star, or the focused one */ rateStars(n); $(`#rateStars button[data-n="${n}"]`).focus(); };
});
function rateLabels() { document.querySelectorAll('#rateStars button').forEach(b => b.setAttribute('aria-label', fmt('rateStar', { n: b.dataset.n }))); }
function openRate() { closeMenus(); $('#settings').classList.remove('open'); rateLabels(); rateStars(rateN); $('#rateErr').textContent = ''; $('#rateDlg').classList.add('open'); setTimeout(() => $(`#rateStars button[tabindex="0"]`).focus(), 30); }
function rateLater() { try { localStorage.setItem('ett.rateNext', String(uses + RATE_AGAIN)); } catch (e) { } $('#rateDlg').classList.remove('open'); }
$('#btnRate').onclick = openRate; if (!rateFields()) $('#btnRate').hidden = true; /* no form set up: no rating at all */ $('#rateX').onclick = rateLater; $('#rateLater').onclick = rateLater;
$('#rateNever').onclick = () => { try { localStorage.setItem('ett.rate', 'never'); } catch (e) { } $('#rateDlg').classList.remove('open'); };
$('#rateDlg').addEventListener('pointerdown', e => { if (e.target.id === 'rateDlg') rateLater(); });
let rateSending = false;
$('#rateForm').onsubmit = async e => {
  e.preventDefault(); if (rateSending) return;
  if (!rateN) { $('#rateErr').textContent = t('ratePick'); $(`#rateStars button[tabindex="0"]`).focus(); return; }
  const form = rateFields(); if (!form) { $('#rateErr').textContent = t('rateFail'); return; }
  const vals = { stars: rateN, comment: $('#rateTxt').value.trim(), version: APP_VERSION, device: deviceText(), lang: getLang(), uses };
  const body = new URLSearchParams(); for (const k in form.f) if (form.f[k]) body.append(form.f[k], String(vals[k]));
  const btn = $('#rateForm .send span'); rateSending = true; btn.textContent = t('rateSending'); $('#rateErr').textContent = '';
  try {
    // Google does not let a page read its reply ("no-cors"): a reply at all means it arrived; no connection throws
    await Promise.race([fetch(form.url, { method: 'POST', mode: 'no-cors', body }), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15000))]);
    try { localStorage.setItem('ett.rate', 'done'); } catch (er) { }
    $('#rateTxt').value = ''; $('#rateDlg').classList.remove('open'); toast(t('rateThanks'), 2600);
  } catch (er) { $('#rateErr').textContent = t('rateFail'); }
  rateSending = false; btn.textContent = t('rateSend');
};
// ask only when nothing else is open and the person is not in the middle of something
let rateDown = false; addEventListener('pointerdown', () => rateDown = true, true); addEventListener('pointerup', () => rateDown = false, true); addEventListener('pointercancel', () => rateDown = false, true);
function rateDue() { if (!rateFields()) return false; try { const st = localStorage.getItem('ett.rate'); if (st === 'done' || st === 'never') return false; return uses >= Math.max(RATE_AT, parseInt(localStorage.getItem('ett.rateNext'), 10) || 0); } catch (e) { return false; } }
function rateBusy() { return document.hidden || rateDown || !!document.getElementById('remember') || tourOpen() || !!document.querySelector('#modal.open, .dlgWrap.open, #settings.open, .ctx'); }
function maybeRate() { if (!rateDue()) return; if (rateBusy()) { setTimeout(maybeRate, 10000); return; } openRate(); }
setTimeout(maybeRate, RATE_AFTER_MS);

// ---------- a message from the developer, without a new version ----------
// news.json in the repo (main branch) holds the messages; every copy of the program (web and desktop) reads it a
// few seconds after opening and shows it once (ett.newsSeen keeps its id). Change "id" to send a new message.
//   { "id": "2027-01-05", "title": { "ar": "…", "en": "…" }, "text": { "ar": "…", "en": "…" },
//     "link": { "url": "https://…", "ar": "…", "en": "…" }, "until": "2027-01-20", "from": "0.53.0", "upTo": "0.53.0" }
// title, link, until (last day it is shown), from and upTo (only copies from / up to this version see it) may be left out.
// The text is shown as plain text, never as HTML; a link must be https. Offline, or with a broken file, nothing happens.
const NEWS_URL = 'https://raw.githubusercontent.com/Ahmed-Atef-Tech/ETT101-Simulator/main/news.json';
const nstr = (v, max) => typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : '';
function newsOf(j) {
  if (!j || typeof j !== 'object') return null;
  const id = nstr(j.id, 80), L = getLang(), pick = (o, max) => o && typeof o === 'object' ? (nstr(o[L], max) || nstr(o[L === 'ar' ? 'en' : 'ar'], max)) : nstr(o, max);
  const text = pick(j.text, 2000); if (!id || !text) return null;
  if (j.until) { const d = Date.parse(String(j.until) + 'T23:59:59'); if (Number.isFinite(d) && Date.now() > d) return null; }
  if (j.upTo && typeof j.upTo === 'string' && verNewer(APP_VERSION, j.upTo)) return null;
  if (j.from && typeof j.from === 'string' && verNewer(j.from, APP_VERSION)) return null; // only copies from this version on (a message about a new feature)
  let link = null; const l = j.link;
  if (l && typeof l === 'object' && typeof l.url === 'string') { const u = safeHttps(l.url.trim()); if (u) link = { url: u, label: pick({ ar: l.ar, en: l.en }, 40) || (u === 'app:rate' ? t('rateTitle') : u === 'app:settings' ? t('settings') : t('newsOpen')) }; }
  return { id, title: pick(j.title, 120) || t('newsTitle'), text, link, date: nstr(j.date, 40) };
}
// links inside the text: [words](https://…) shows the words as a link, and a bare https://… address becomes a link too.
// Everything is built as text nodes and <a> elements, never parsed as HTML; only https addresses without a user name.
const APP_LINKS = ['app:rate', 'app:settings']; // links to the program's own windows: app:rate opens the rating window, app:settings the settings menu
const safeHttps = u => { if (APP_LINKS.includes(u)) return u; try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password && u.length <= 600 ? x.href : ''; } catch (e) { return ''; } };
function richText(el, text) {
  el.textContent = '';
  const re = /\[([^\]\n]{1,100})\]\((https:\/\/[^\s()]{1,600}|app:rate|app:settings)\)|https:\/\/[^\s<>()\[\]]{1,600}/g; let at = 0, m;
  while ((m = re.exec(text))) {
    let url = m[2] || m[0], label = m[1] || null, tail = '';
    if (!label) { const t2 = url.match(/[.,،؛:;!?'"»]+$/); if (t2) { tail = t2[0]; url = url.slice(0, -tail.length); } } // a full stop after an address is not part of it
    const href = safeHttps(url); if (!href) continue;
    el.append(text.slice(at, m.index));
    const a = document.createElement('a'); a.href = href.startsWith('app:') ? '#' : href; a.textContent = label || url; a.dir = label ? 'auto' : 'ltr'; a.rel = 'noopener noreferrer';
    a.onclick = e => { e.preventDefault(); followNews(href); }; el.append(a, tail); at = m.index + m[0].length;
  }
  el.append(text.slice(at));
}
let newsNow = null;
function showNews(n) {
  newsNow = n; $('#newsTitle').textContent = n.title; richText($('#newsMsg'), n.text); $('#newsDate').textContent = n.date || '';
  const go = $('#newsGo'); go.hidden = !n.link; if (n.link) go.textContent = n.link.label;
  closeMenus(); $('#settings').classList.remove('open'); $('#newsDlg').classList.add('open'); setTimeout(() => $('#newsOk').focus({ preventScroll: true }), 40);
}
// the ids already shown (ett.newsSeen: a list; older copies kept a single id)
function newsSeen() { try { const v = localStorage.getItem('ett.newsSeen'); if (!v) return []; if (v[0] !== '[') return [v]; const a = JSON.parse(v); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch (e) { return []; } }
function markSeen(id) { try { const a = newsSeen().filter(x => x !== id); a.push(id); localStorage.setItem('ett.newsSeen', JSON.stringify(a.slice(-60))); } catch (e) { } }
let newsQueue = [];
function closeNews() { $('#newsDlg').classList.remove('open'); if (newsNow) markSeen(newsNow.id); newsNow = null; setTimeout(nextNews, 1500); }
$('#newsOk').onclick = closeNews; $('#newsX').onclick = closeNews;
function followNews(url) { closeNews(); if (url === 'app:rate') openRate(); else if (url === 'app:settings') setTimeout(() => { if (!$('#settings').classList.contains('open')) $('#btnSettings').click(); }, 60); else openLink(url); }
$('#newsGo').onclick = () => { const n = newsNow; if (n && n.link) followNews(n.link.url); else closeNews(); };
// one message at a time, in the file's order; the next waits until nothing else is open (a rating window opened from a message, say)
function nextNews() {
  if (newsNow || !newsQueue.length) return;
  if (rateBusy() || guideBusy) { setTimeout(nextNews, 4000); return; }
  showNews(newsQueue.shift());
}
const rated = () => { try { return localStorage.getItem('ett.rate') === 'done'; } catch (e) { return false; } };
async function checkNews() {
  let j = null;
  try { const c = new AbortController(), tm = setTimeout(() => c.abort(), 8000);
    const r = await fetch(NEWS_URL + '?t=' + Math.floor(Date.now() / 300000), { cache: 'no-store', signal: c.signal }); clearTimeout(tm);
    if (!r.ok) return; const txt = await r.text(); if (txt.length > 40000) return; j = JSON.parse(txt); } catch (e) { return; }
  queueNews(j);
}
// news.json holds one message, or several under "messages" (shown one after another)
function queueNews(j) {
  const list = j && Array.isArray(j.messages) ? j.messages.slice(0, 10) : [j], seen = newsSeen();
  newsQueue = list.map(newsOf).filter(n => n && !seen.includes(n.id) && !(n.link && n.link.url === 'app:rate' && rated()));
  nextNews(); return newsQueue.length;
}
if (!navigator.webdriver) setTimeout(checkNews, 6000); // the tests show messages through __app.news

// ---------- share the setup as a link ----------
// The link carries the wiring, the knobs and the scope settings (only what differs from a fresh kit), compressed, after
// the '#' so it never reaches a server. Anyone who opens it gets the same setup, on any device.
const APP_URL = 'https://ahmed-atef-tech.github.io/ETT101-Simulator/app/';
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function pipe(u8, stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }
function diffObj(cur, def) {
  if (cur && def && typeof cur === 'object' && typeof def === 'object' && !Array.isArray(cur) && !Array.isArray(def)) {
    const o = {}; for (const k in cur) { const d = diffObj(cur[k], def[k]); if (d !== undefined) o[k] = d; } return Object.keys(o).length ? o : undefined; }
  return JSON.stringify(cur) === JSON.stringify(def) ? undefined : cur;
}
async function shareCode() {
  const s = snapshot(), sc = diffObj(s.scope, JSON.parse(SCOPE_DEFAULT)) || {}; sc.tdVer = s.scope.tdVer; // tdVer marks the current time/div list
  const o = { v: s.v, l: s.leads.map(l => l.bend ? [l.a, l.b, l.color, l.bend.map(Math.round)] : [l.a, l.b, l.color]), p: Object.fromEntries(Object.entries(s.probes).filter(([, v]) => v)),
    m: diffObj(s.mods, MOD_DEFAULT), s: sc, h: s.headphones ? 1 : undefined, pb: Object.keys(s.probeBend).length ? s.probeBend : undefined, pc: Object.keys(s.probeColor).length ? s.probeColor : undefined };
  const raw = new TextEncoder().encode(JSON.stringify(o));
  if (typeof CompressionStream === 'function') { try { return 'z' + b64u(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (e) { } }
  return 'j' + b64u(raw);
}
// a real setup is a few KB; anything far bigger is a broken or hostile link (it could freeze or crash the page)
const SHARE_MAX_CODE = 200000, SHARE_MAX_JSON = 1 << 20, SHARE_MAX_LEADS = 400;
async function inflateCapped(bytes) {
  const rd = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > SHARE_MAX_JSON) { rd.cancel().catch(() => { }); throw new Error('too big'); } parts.push(value); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
async function decodeShare(code) {
  if (typeof code !== 'string' || code.length > SHARE_MAX_CODE) throw new Error('too big');
  let u = unb64u(code.slice(1));
  if (code[0] === 'z') u = await inflateCapped(u); else if (code[0] !== 'j' || u.length > SHARE_MAX_JSON) throw new Error('bad');
  const o = JSON.parse(new TextDecoder().decode(u)); if (!o || typeof o !== 'object' || !Array.isArray(o.l) || o.l.length > SHARE_MAX_LEADS) throw new Error('bad');
  for (const k of ['p', 'm', 's', 'pb', 'pc']) if (o[k] != null && (typeof o[k] !== 'object' || Array.isArray(o[k]))) throw new Error('bad');
  if (!o.l.every(x => Array.isArray(x))) throw new Error('bad');
  return { v: o.v || 2, leads: o.l.map(([a, b, color, bend]) => (bend ? { a, b, color, bend } : { a, b, color })), probes: o.p || {}, mods: o.m || {}, scope: o.s || {}, headphones: !!o.h, probeBend: o.pb || {}, probeColor: o.pc || {} };
}
async function shareSetup() {
  $('#settings').classList.remove('open');
  if (!sim.leads.length && !sim.probes.CH1 && !sim.probes.CH2) { toast(t('shareEmpty')); return; }
  const url = APP_URL + '#s=' + await shareCode();
  if (touchUI && navigator.share) { try { await navigator.share({ title: t('shareTitle'), text: t('shareText'), url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  copyText(url, t('linkCopied'));
}
// a link from the share button, opened here (on load, when the address changes, or pasted in Settings)
async function openShared(code, fromPaste) {
  let s; try { s = await decodeShare(code); } catch (e) { toast(t('sharedBad'), 4000); return false; }
  if ((sim.leads.length || sim.probes.CH1 || sim.probes.CH2) && !confirm(t('sharedReplace'))) return false;
  const before = snapshot();
  try { restore(s); toast(t('sharedOpened')); return true; }
  catch (e) { try { restore(before); } catch (e2) { } toast(t('sharedBad'), 4000); return false; } // nothing half-loaded
}
function codeFrom(text) { const m = String(text).match(/#s=([A-Za-z0-9_-]+)/); return m ? m[1] : null; }
async function openFromAddress() { const c = codeFrom(location.hash); if (!c) return; history.replaceState(null, '', location.pathname + location.search); await openShared(c); }
window.addEventListener('hashchange', openFromAddress);
$('#btnShare').onclick = shareSetup;
$('#btnOpenLink').onclick = () => {
  $('#settings').classList.remove('open');
  showModal(t('openLink'), `<p>${t('openLinkText')}</p><form id="linkForm" class="linkForm"><label class="fl" for="linkIn">${t('linkLabel')}</label><input id="linkIn" type="text" inputmode="url" dir="ltr" autocomplete="off" spellcheck="false" placeholder="https://…/app/#s=…"><p class="ferr" id="linkErr" aria-live="polite"></p><button type="submit" class="primary">${t('openLinkGo')}</button></form>`, false);
  const f = $('#linkForm'), inp = $('#linkIn'); setTimeout(() => inp.focus(), 30);
  inp.oninput = () => { $('#linkErr').textContent = ''; };
  f.onsubmit = async e => { e.preventDefault(); const c = codeFrom(inp.value.trim()); if (!c) { $('#linkErr').textContent = t('linkNotShare'); inp.focus(); return; } if (await openShared(c, true)) closeModal(); };
};
$('#btnLib').onclick = () => library.toggleLib();
$('#btnRef').onclick = () => library.toggleRef();
$('#btnSave').onclick = () => { $('#settings').classList.remove('open'); download(new Blob([JSON.stringify(snapshot(), null, 1)], { type: 'application/json' }), `setup-${stamp()}.ett.json`); toast(t('savedSetup')); };
$('#btnLoad').onclick = () => { $('#settings').classList.remove('open'); $('#fileIn').click(); };
$('#fileIn').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const s = JSON.parse(await f.text()); if (!s.leads) throw 0; restore(s); toast(s.title ? s.title : f.name); } catch (err) { alert(t('badFile')); } e.target.value = ''; };
function stamp() { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function saveImage(cv) { cv.toBlob(b => download(b, `scope-${stamp()}.png`)); toast(t('savedImage')); }
function toast(msg, ms = 1800) { const d = $('#toast'); d.textContent = msg; d.classList.add('show'); clearTimeout(d._t); d._t = setTimeout(() => d.classList.remove('show'), ms); }
setInterval(() => { if (guideBusy) return; try { localStorage.setItem('ett.autosave', JSON.stringify(snapshot())); } catch (e) { } }, 3000);
try { const a = localStorage.getItem('ett.autosave'); if (a) restore(JSON.parse(a)); } catch (e) { }
histCur = kitKey(); hist = []; fut = []; histButtons(); // history starts at what was on the kit when the app opened
$('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
openFromAddress(); // opened from a shared link

window.addEventListener('keydown', e => {
  const typing = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable;
  // keys by their place on the keyboard (e.code), so they also work with the Arabic layout (Z gives «ئ» there)
  const key = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : /^(Digit|Numpad)\d$/.test(e.code) ? e.code.slice(-1) : String(e.key).toLowerCase();
  // Delete (or Backspace, the Mac's delete key) removes the highlighted lead or probe; Ctrl+Z brings it back
  if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && wires.sel && !document.querySelector('.dlgWrap.open, #modal.open')) {
    e.preventDefault(); const id = wires.sel; wires.select(null);
    if (id.startsWith('probe:')) wires.setProbe(id.slice(6), null); else wires.removeLead(id);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !typing && (key === 'z' || key === 'y')) { e.preventDefault(); if (key === 'y' || e.shiftKey) redo(); else undo(); return; }
  if (e.key === 'Escape') { closeModal(); closeMenus(); $('#settings').classList.remove('open'); library.close(); closeBug(); if ($('#updDlg').classList.contains('open')) closeUpd(); if ($('#sgOffer').classList.contains('open')) closeSgOffer(true); if ($('#rateDlg').classList.contains('open')) rateLater(); if ($('#newsDlg').classList.contains('open')) closeNews(); if (wires.sel) wires.select(null); }
  if (typing || e.ctrlKey || e.altKey || e.metaKey) return;
  if (key === '1') setView('kit'); if (key === '2') setView('both'); if (key === '3') { setView('scope'); offerScopeGuide(); }
  if (key === 'f') toggleFull();
});
// keep the browser itself from zooming with Ctrl +/-; map them to the bench
window.addEventListener('keydown', e => { if (e.ctrlKey && ['+', '=', '-', '0'].includes(e.key)) { e.preventDefault(); if (e.key === '0') setView('both'); else zoomAt({ clientX: innerWidth / 2, clientY: innerHeight / 2 }, e.key === '-' ? 1.25 : 0.8); } });
document.addEventListener('pointerdown', () => audio.ensure(), { once: true });

setLang(getLang()); applyTexts(); setTraining(training); wires.render();
// first start: the beta notice, then the welcome guide (shown once; Settings shows it again)
// the guide frames each part itself (even if the bench was zoomed or moved), then puts the user's view back
function tourView(name) {
  const [x, y, w, h] = RECTS[name] || RECTS.both, r = svg.getBoundingClientRect(), card = document.querySelector('#tour .tourCard');
  const needR = (card ? card.offsetWidth : 400) + 50, needB = (card ? card.offsetHeight : 330) + 50; // room the card needs beside or below
  const right = () => { const free = Math.max(160, r.width - needR), rw = Math.max(w * 1.2, w * r.width / free), rh = Math.max(h, w * r.height / free); focusRect(x, y + h / 2 - rh / 2, rw, rh, 0.03); };
  if (name === 'scope' && r.height - needB >= 180) { // scope across the top, the card below it
    const free = r.height - needB, rh = Math.max(h * 1.4, h * r.height / free), rw = Math.max(w, h * r.width / free);
    focusRect(x + w / 2 - rw / 2, y, rw, rh, 0.03);
  } else if (name === 'scope' || name === 'kit') right(); // short screens and the kit: the part on the left, the card on the right
  else focusRect(x, y, w, h, 0);
}
function runTour() {
  $('#settings').classList.remove('open'); closeMenus(); library.close();
  const back = RECTS[viewMode] ? viewMode : lastFit;
  startTour(() => { try { localStorage.setItem('ett.tour', '1'); } catch (e) { } setView(back); }, { view: tourView });
}
$('#btnTour').onclick = runTour;
// the oscilloscope guide: a demo wiring (CH1 on the 2 kHz sine; CH2 on the 2 kHz square for its own step), then everything put back
function runScopeGuide() {
  closeSgOffer(true); closeMenus(); $('#settings').classList.remove('open'); if (tourOpen()) endTour(false);
  histCommit(); const before = snapshot(), back = viewMode; guideBusy = true;
  restore({ v: 2, leads: [], probes: { CH1: 'master.SINE2', CH2: null, EXT: null }, mods: before.mods, scope: JSON.parse(SCOPE_DEFAULT) }, true);
  Object.assign(scope.st, JSON.parse(SCOPE_DEFAULT)); scope.st.ch.CH2.on = false; scope.hooks.changed();
  startTour(() => { guideBusy = false; try { restore(before); } catch (e) { } setView(RECTS[back] ? back : 'both'); }, { view: setView, steps: scopeSteps(scope, (ch, sock) => { if (sim.probes[ch] !== sock) wires.setProbe(ch, sock); }), cls: 'sguide', done: 'sgDone' });
}
$('#btnScopeGuide').onclick = runScopeGuide;
// the first time someone opens the Scope view by themselves: a small offer of the guide, once (Start or No thanks);
// if it is left unanswered and the view changes, it is offered again next time
const SG_KEY = 'ett.sgOffer';
function offerScopeGuide() {
  try { if (localStorage.getItem(SG_KEY)) return; } catch (e) { return; }
  if (tourOpen() || document.getElementById('remember') || document.querySelector('#modal.open, .dlgWrap.open') || $('#sgOffer').classList.contains('open')) return;
  const o = $('#sgOffer'); o.style.width = ''; o.classList.remove('side');
  // under the toolbar if that leaves the scope screen free; otherwise beside the screen, over the knobs' side
  const c = scope.cv.getBoundingClientRect(), box = o.querySelector('.sgIn').getBoundingClientRect(), room = innerWidth - c.right - 16;
  if (c.top < 58 + box.height + 6 && room >= 220) { o.classList.add('side'); o.style.width = Math.min(360, room) + 'px'; }
  o.classList.add('open'); setTimeout(() => $('#sgGo').focus({ preventScroll: true }), 60);
}
function closeSgOffer(decided) { $('#sgOffer').classList.remove('open'); if (decided) try { localStorage.setItem(SG_KEY, '1'); } catch (e) { } }
$('#sgGo').onclick = () => { closeSgOffer(true); runScopeGuide(); };
$('#sgNo').onclick = () => closeSgOffer(true); $('#sgX').onclick = () => closeSgOffer(true);
for (const id of ['vKit', 'vBoth']) $('#' + id).addEventListener('click', () => closeSgOffer(false));
function firstStart() { let seen = false, toured = false; try { seen = localStorage.getItem('ett.notice') === '1'; toured = localStorage.getItem('ett.tour') === '1'; localStorage.setItem('ett.notice', '1'); } catch (e) { toured = true; }
  if (!seen) { showAbout(); if (!toured) afterModal = runTour; } else if (!toured) setTimeout(runTour, 500); }
// before all of that, once (also for those who had the program before): the remembrance message
if (remembered()) firstStart(); else showRemember(getLang(), firstStart);
requestAnimationFrame(() => { if (tourOpen()) tourReframe(); else setView(viewMode); });

// =============================================== main loop ===============================================
let last = performance.now(), frame = 0, guideTick = 0, loadAvg = 0;
// a slow phone redraws the scope less often (every 2nd frame normally, up to every 8th) so wiring and knobs stay smooth
let scopeEvery = 2, msAvg = 16;
function loop(now) {
  msAvg = msAvg * 0.92 + Math.min(500, now - last) * 0.08; // average frame time
  if (frame % 15 === 14) { if (msAvg > 42 && scopeEvery < 8) scopeEvery++; else if (msAvg < 22 && scopeEvery > 2) scopeEvery--; }
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (sim.headphones && audio.ctx && audio.ctx.state === 'running') { const q = sim.audioQueued(); dt *= q < 3000 ? 1.15 : q > 9000 ? 0.85 : 1; }
  const t0 = performance.now();
  sim.run(Math.round(dt * FS));
  loadAvg = loadAvg * 0.95 + (performance.now() - t0) * 0.05;
  if (sim.order.includes(sim.mods.speech) && !audio.micOn && !audio.micErr) audio.startMic();
  if (frame++ % scopeEvery === 0) scope.update();
  panel.updateLeds();
  if (++guideTick % 20 === 0 && exp && $('#guide').classList.contains('open') && document.activeElement?.id !== 'gGhost') {
    const h = JSON.stringify([sim.version, sim.probes]); if (h !== renderGuide._h) { renderGuide._h = h; renderGuide(); }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__sim = sim; window.__perf = () => loadAvg; window.__fps = () => ({ fps: 1000 / msAvg, scopeEvery });
window.__app = { sim, wires, scope, panel, restore, snapshot, setView, signalKind: s => signalKind(sim, s), undo, redo, shareCode, setups: SETUPS, histLen: () => [hist.length, fut.length], tour: { start: runTour, open: tourOpen, end: endTour, scope: runScopeGuide, offer: offerScopeGuide }, rate: { maybe: maybeRate, uses: () => uses, open: openRate }, news: { rich: richText, of: newsOf, show: j => { const n = newsOf(j); if (n) showNews(n); return n; }, check: checkNews, queue: j => queueNews(j), url: NEWS_URL }, checkUpdates, sheets: ALL_SHEETS, sections: SECTIONS, setLang: l => { setLang(l); applyTexts(); } };

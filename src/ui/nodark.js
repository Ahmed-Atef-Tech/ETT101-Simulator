// Keeps the program's own colours when the browser has a "dark mode" extension or forced dark mode turned on.
// The kit, the scope and the leads are drawn in their real colours (red, yellow, the scope's blue screen); a recoloured
// page hides labels and makes leads look like the wrong ones.
//   1. index.html: <meta name="color-scheme" content="only light"> opts out of Chrome's and Android's automatic dark
//      theme, and <meta name="darkreader-lock"> tells Dark Reader to stay off this page (it checks for it on load
//      and removes its colours if the tag appears later).
//   2. Here: other extensions add their own style sheets, a CSS filter (invert) on the page, or marks on <html>. Our own
//      style sheet carries data-ett; any other sheet that looks like a dark theme is switched off, an inverting filter
//      on <html>/<body> is removed, and the same happens again whenever the extension adds something.
// Windows high-contrast mode is an accessibility setting, not an extension: it is left alone.
const MARK = /dark-?reader|night-?eye|dark-?mode|night-?mode|dark-?theme|darkify|midnight|lizard|\bmlz|deluminate|turn-?off|noir|nightshift|night-?owl/i;
const INVERT = /filter\s*:[^;}]*invert\(/i;
const LOUD = /(?:background(?:-color)?|(?:^|[\s;{])color|border-color|fill|stroke)\s*:[^;}]*!important/gi;

function sheetText(node) {
  try { const s = node.sheet; if (!s) return node.textContent || ''; return [...s.cssRules].map(r => r.cssText).join('\n'); } catch (e) { return node.textContent || ''; }
}
function markOf(node) {
  if (!node || !node.attributes) return false;
  for (const a of node.attributes) if (MARK.test(a.name) || MARK.test(a.value)) return true;
  return false;
}
// a style sheet that is not ours and recolours the page
function darkSheet(node) {
  if (node.hasAttribute('data-ett')) return false;
  if (markOf(node)) return true;
  const txt = sheetText(node);
  if (!txt) return false;
  return INVERT.test(txt) || (txt.match(LOUD) || []).length >= 8;
}
function quiet(node) {
  if (node.media === 'not all' && (!node.sheet || node.sheet.disabled)) return;
  node.media = 'not all'; // keeps it off even if the extension rewrites the sheet
  try { if (node.sheet) node.sheet.disabled = true; } catch (e) { }
  node.setAttribute('data-ett-off', '');
}
function sweep() {
  for (const n of document.querySelectorAll('style:not([data-ett]), link[rel~="stylesheet"]:not([data-ett])')) if (darkSheet(n)) quiet(n);
  for (const el of [document.documentElement, document.body]) {
    if (!el) continue;
    if (el.style && INVERT.test('filter:' + el.style.filter)) el.style.removeProperty('filter');
    for (const a of [...el.attributes]) if (a.name !== 'style' && a.name !== 'class' && MARK.test(a.name)) el.removeAttribute(a.name);
  }
  try { // sheets added without an element
    const keep = document.adoptedStyleSheets.filter(s => { let t = ''; try { t = [...s.cssRules].map(r => r.cssText).join('\n'); } catch (e) { } return !(INVERT.test(t) || (t.match(LOUD) || []).length >= 8 || MARK.test(t.slice(0, 2000))); });
    if (keep.length !== document.adoptedStyleSheets.length) document.adoptedStyleSheets = keep;
  } catch (e) { }
}
let pending = 0;
const later = () => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; sweep(); }); };
export function keepOwnColours() {
  sweep();
  const mo = new MutationObserver(later);
  mo.observe(document.documentElement, { attributes: true, childList: true });
  if (document.head) mo.observe(document.head, { childList: true, subtree: true, characterData: true });
  if (document.body) mo.observe(document.body, { attributes: true, attributeFilter: ['style'], childList: true });
  setInterval(sweep, 3000); // some extensions put their sheets back on a timer
}

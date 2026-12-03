// A short remembrance shown once, before anything else, the first time the program opens (web and desktop alike).
// The picture fades in very slowly, the words one line after another, the button last.
// The fonts it uses (Noto Naskh Arabic, Amiri) are cut down to the letters of this message only: after changing the
// words below, run  python3 tools/remember_fonts.py  so the fonts still have every letter.
import pic from '../assets/remember.webp';

const KEY = 'ett.remember';
const AR = {
  lead: 'بينما نعيش يومنا بأمان، لنا إخوةٌ في غزة، والسودان، وكل بقاع العالم يواجهون القتل والترويع كل يوم؛',
  ask: 'فلا تنسوهم من الدعم والدعاء، وتذكّروا أن <em>أقل القليل يصنع فرقاً</em>.',
  who: 'قال رسول الله ﷺ:',
  hadith: 'واللهُ في عونِ العبدِ ما كان العبدُ في عونِ أخيه',
  src: 'رواه مسلم',
  go: 'متابعة',
  alt: 'أطفال وعائلات يجلسون بين أنقاض المباني، ونبتة خضراء صغيرة تنمو أمامهم',
};
// shown under each Arabic line when the program is in English
const EN = {
  lead: 'While we live our day in safety, our brothers and sisters in Gaza, Sudan and across the world face killing and terror every day.',
  ask: 'Do not forget them in your support and your prayers; even the smallest bit makes a difference.',
  hadith: '“Allah is in the help of His servant as long as the servant is in the help of his brother.” (Muslim)',
  go: 'Continue',
  alt: 'Children and families sitting among the ruins of buildings, with a small green sprout growing in front of them',
};

// --rmK zooms the words and the button (1 → 0.62), --rmP shortens the picture (1 → 0.35)
function fit(el) {
  const card = el.querySelector('.card'), txt = el.querySelector('.txt');
  el.classList.add('rmMeasure'); // measure the lines where they end up, not mid-way through their entrance
  const over = () => card.scrollHeight > card.clientHeight + 1 || txt.scrollHeight > txt.clientHeight + 1;
  let k = 1, p = 1; const set = () => { el.style.setProperty('--rmK', k.toFixed(2)); el.style.setProperty('--rmP', p.toFixed(2)); };
  set();
  for (let i = 0; i < 40 && over(); i++) {
    if (k > 0.88) k -= 0.04; else if (p > 0.6) p -= 0.1; else if (k > 0.72) k -= 0.04; else if (p > 0.35) p -= 0.05; else if (k > 0.62) k -= 0.03; else break;
    set();
  }
  el.classList.remove('rmMeasure');
}

export function remembered() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } }

// done() runs once the message has faded away
export function showRemember(lang, done) {
  const en = lang !== 'ar', E = s => en ? `<span class="en">${s}</span>` : '';
  const el = document.createElement('div');
  el.id = 'remember'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'rmLead');
  el.innerHTML = `<div class="card" tabindex="-1">
    <div class="pic"><img src="${pic}" alt="${en ? EN.alt : AR.alt}"></div>
    <div class="txt" lang="ar" dir="rtl">
      <p class="ln lead" id="rmLead">${AR.lead}${E(EN.lead)}</p>
      <p class="ln ask">${AR.ask}${E(EN.ask)}</p>
      <div class="ln hadith"><span class="who">${AR.who}</span><q>${AR.hadith}</q><span class="src">${AR.src}</span>${E(EN.hadith)}</div>
      <div class="ln go"><button type="button" id="rmOK">${en ? EN.go : AR.go}</button></div>
    </div></div>`;
  document.body.appendChild(el);
  const btn = el.querySelector('#rmOK');
  // always fit the screen, button included, with no scrolling: shrink the words a little, then the picture, until it fits
  let raf = 0;
  const refit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fit(el)); };
  fit(el); if (document.fonts) document.fonts.ready.then(refit);
  addEventListener('resize', refit); if (window.visualViewport) visualViewport.addEventListener('resize', refit);
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    try { localStorage.setItem(KEY, '1'); } catch (e) { }
    removeEventListener('keydown', onKey, true);
    removeEventListener('resize', refit); if (window.visualViewport) visualViewport.removeEventListener('resize', refit);
    el.classList.add('out');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => { el.remove(); done && done(); }, reduce ? 0 : 900);
  };
  // the message sits above everything: keys go nowhere else while it is open
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') { e.preventDefault(); btn.focus(); }
    else if (e.key === 'Enter' && document.activeElement !== btn) { e.preventDefault(); close(); }
    e.stopPropagation();
  };
  addEventListener('keydown', onKey, true);
  btn.onclick = close;
  el.querySelector('.card').focus({ preventScroll: true }); // Tab or Enter reach the button; Esc closes
}

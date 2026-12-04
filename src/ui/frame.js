// The web version may not be shown inside another site's page (clickjacking: a site could lay its own buttons over
// ours, or pass it off as theirs). GitHub Pages cannot send the header that forbids this, so the page checks itself:
// inside a frame from another site it shows only a link that opens the simulator on its own address.
const HOME = 'https://ahmed-atef-tech.github.io/ETT101-Simulator/app/';
export function framedByOtherSite() {
  try { if (window.top === window.self) return false; return window.top.location.origin !== location.origin; } // reading the top's origin throws when it is another site
  catch (e) { return true; }
}
export function refuseFraming() {
  if (!framedByOtherSite()) return false;
  const home = /\.github\.io$/.test(location.hostname) ? HOME : location.origin + location.pathname;
  document.documentElement.classList.add('framed');
  const go = () => { const d = document.createElement('div'); d.id = 'framed';
    d.innerHTML = `<div class="fbox"><p lang="ar" dir="rtl">هذه الصفحة معروضة داخل موقع آخر. افتح المحاكي من موقعه الأصلي:</p><p lang="en">This page is shown inside another site. Open the simulator on its own address:</p><a href="${home}" target="_blank" rel="noopener noreferrer">${home}</a></div>`;
    document.body.appendChild(d); };
  if (document.body) go(); else addEventListener('DOMContentLoaded', go);
  return true;
}

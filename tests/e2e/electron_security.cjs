// Security checks of the desktop program (Electron main process + preload), run locally:
//   node node_modules/electron/install.js   (once, to get the Electron binary)
//   xvfb-run -a node tests/e2e/electron_security.cjs      (Linux; on Windows/macOS just node …)
// Exits 1 if any check fails.
const { _electron } = require('playwright'); const path = require('path');
const R = path.resolve(__dirname, '../..');
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
(async () => {
  const exe = require(path.join(R, 'node_modules/electron'));
  const app = await _electron.launch({ executablePath: exe, args: [R, '--no-sandbox'] });
  await app.evaluate(({ shell }) => { global.__opened = []; shell.openExternal = async u => { global.__opened.push(u); }; });
  const w = await app.firstWindow(); await w.waitForFunction(() => window.__app, null, { timeout: 30000 });
  const start = w.url(), opened = () => app.evaluate(() => global.__opened.splice(0));
  const r = await w.evaluate(() => ({ process: typeof process, require: typeof require, keys: Object.keys(window.ett || {}).sort().join(',') }));
  ok(r.process === 'undefined' && r.require === 'undefined', 'no Node.js inside the page');
  ok(r.keys === 'checkUpdate,installUpdate,links,openExternal,version', 'the page sees only five safe functions: ' + r.keys);
  await w.evaluate(async () => { for (const u of ['https://www.youtube.com/watch?v=ok', 'http://plain.example', 'javascript:alert(1)', 'file:///etc/passwd', 'https://user:pw@evil.example', 'smb://evil/share', 'ms-msdt:/id', 'https://' + 'a'.repeat(3000) + '.com']) await window.ett.openExternal(u); });
  await w.waitForTimeout(300); ok(JSON.stringify(await opened()) === '["https://www.youtube.com/watch?v=ok"]', 'only plain https links open in the browser');
  for (const u of ['file:///etc/passwd', 'https://evil.example/', 'data:text/html,<h1>x</h1>']) { await w.evaluate(u => { location.href = u; }, u).catch(() => { }); await w.waitForTimeout(600); }
  ok(w.url() === start, 'the window never leaves our page'); await opened();
  await w.evaluate(() => { window.open('https://new.example/'); window.open('file:///etc/passwd'); window.open('javascript:1'); }); await w.waitForTimeout(400);
  ok((await app.windows()).length === 1, 'no new windows'); ok(JSON.stringify(await opened()) === '["https://new.example/"]', 'window.open only hands https to the browser');
  ok(/blocked/.test(await w.evaluate(() => fetch('file:///etc/passwd').then(r => r.text()).then(t => 'READ ' + t.slice(0, 8), e => 'blocked'))), 'the page cannot read other files on the disk');
  const frame = await w.evaluate(() => new Promise(r => { const f = document.createElement('iframe'); f.src = 'file:///etc/passwd'; f.onload = () => { let t = ''; try { t = f.contentDocument.body.innerText.slice(0, 8); } catch (e) { } r(t); }; setTimeout(() => r(''), 2000); document.body.appendChild(f); }));
  ok(!/root/.test(frame), 'nor through a frame');
  const perms = await w.evaluate(async () => { const q = async n => { try { return (await navigator.permissions.query({ name: n })).state; } catch (e) { return 'n/a'; } }; return [await q('camera'), await q('geolocation'), await q('notifications')]; });
  ok(perms.every(x => x === 'denied'), 'camera, location and notifications refused: ' + perms);
  await app.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

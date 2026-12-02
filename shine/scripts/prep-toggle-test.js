// Tests closing the meeting prep card (one meeting) and turning it off in Settings.
// Usage: node shine/scripts/prep-toggle-test.js <outDir>   (run from repo root, needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2] || require('os').tmpdir();
fs.writeFileSync(path.join(out, 'prep.html'), '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0}[hidden]{display:none!important}</style></head><body>' + fs.readFileSync('shine/app/shine.html', 'utf8') + '</body></html>');
const items = [
  { id: 'e1', type: 'event', title: 'Jay / Sean Weekly', area: 'work', date: '2026-12-01', time: '10:00', endTime: '10:30', status: 'open', people: [] },
  { id: 'e2', type: 'event', title: 'Partner sync', area: 'work', date: '2026-12-01', time: '11:00', endTime: '11:30', status: 'open', people: [] }];
(async () => {
  const b = await chromium.launch();
  const check = (l, ok) => console.log((ok ? 'ok  ' : 'FAIL') + ' ' + l);
  const ctx = await b.newContext({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 1, timezoneId: 'America/Chicago' });
  await ctx.addInitScript(I => { if (!localStorage.getItem('hub.items')) localStorage.setItem('hub.items', JSON.stringify(I)); window.claude = { use: async () => null }; }, items);
  const p = await ctx.newPage(); await p.clock.install({ time: new Date('2026-12-01T15:40:00Z') });
  await p.goto('file://' + path.join(out, 'prep.html') + '#today'); await p.waitForTimeout(400);
  check('prep card shows the next meeting', /Jay \/ Sean Weekly/.test(await p.textContent('.prep').catch(() => '')));
  check('card has a close button', !!(await p.$('.prep [data-act="prep-hide"]')));
  await p.screenshot({ path: path.join(out, 'prep-close.png') });
  await p.click('.prep [data-act="prep-hide"]'); await p.waitForTimeout(200);
  check('closing hides that meeting (next one within 2h shows instead)', !/Jay/.test(await p.textContent('.prep').catch(() => '')));
  await p.reload(); await p.waitForTimeout(800);
  check('closed meeting stays closed after reload', !/Jay/.test(await p.textContent('.prep').catch(() => '')));
  await p.clock.setFixedTime(new Date('2026-12-01T16:21:00Z')); await p.reload(); await p.waitForTimeout(800);
  check('while the closed meeting runs, the next meeting card still shows', /Partner sync/.test(await p.textContent('.prep').catch(() => '')));
  while (await p.$('[data-act="al-ok"]')) { await p.click('[data-act="al-ok"]'); await p.waitForTimeout(100); }
  await p.click('[data-act="settings-open"]'); await p.waitForTimeout(150);
  check('settings has a prep card switch (on)', (await p.getAttribute('[data-act="set-prep"]', 'aria-checked')) === 'true');
  await p.click('[data-act="set-prep"]'); await p.waitForTimeout(150);
  check('switch turns off', (await p.getAttribute('[data-act="set-prep"]', 'aria-checked')) === 'false');
  await p.click('[data-act="dlg-close"]'); await p.waitForTimeout(150);
  check('turned off: no prep card at all', !(await p.$('.prep')));
  await p.reload(); await p.waitForTimeout(800);
  check('off setting persists after reload', !(await p.$('.prep')));
  await ctx.close(); await b.close();
})();

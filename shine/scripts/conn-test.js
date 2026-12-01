// Tests the connection manager: status per connector, warning strip, reconnect link, and auto-resume after login.
// Usage: node shine/scripts/conn-test.js <outDir>   (run from repo root, needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2] || require('os').tmpdir();
fs.writeFileSync(path.join(out, 'conn.html'), '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0}[hidden]{display:none!important}</style></head><body>' + fs.readFileSync('shine/app/shine.html', 'utf8') + '</body></html>');
(async () => {
  const b = await chromium.launch();
  const check = (l, ok) => console.log((ok ? 'ok  ' : 'FAIL') + ' ' + l);
  const ctx = await b.newContext({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 1, timezoneId: 'America/Chicago' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hub.items', '[]');
    localStorage.setItem('hub.mail', JSON.stringify({ checkedDay: '2026-12-01', checkedAt: '2026-12-01T14:00:00Z', me: 'me@x.example', seen: {}, results: [] }));
    window.__calAuth = 'needs_reauth'; window.__calls = [];
    const mcp = {
      listTools: async () => ({ servers: [{ server: 'Gmail', authStatus: 'connected', tools: [] }, { server: 'Google Calendar', authStatus: window.__calAuth, tools: [] }] }),
      callTool: async (srv, tool) => { window.__calls.push(srv + ':' + tool);
        if (srv === 'Google Calendar' && window.__calAuth === 'needs_reauth') throw { code: 'needs_reauth', server: srv, message: 'expired' };
        return srv === 'Google Calendar' ? { payload: { events: [] } } : { payload: { threads: [] } }; } };
    const perms = { state: async n => n ? 'granted' : { 'mcp:Gmail': 'granted', 'mcp:Google Calendar': 'granted', sample: 'granted' }, request: async () => ({}), manage: async () => {} };
    const sample = Object.assign(async () => ({ text: '' }), { json: async () => [] });
    window.claude = { use: async n => n === 'mcp' ? mcp : n === 'sample' ? sample : n === 'permissions' ? perms : null };
  });
  const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-01T15:00:00Z'));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(out, 'conn.html') + '#today'); await p.waitForTimeout(1200);
  const warn = await p.textContent('#conn-warn');
  check('warning strip when Calendar login expired', /Google 캘린더/.test(warn) && /다시 로그인 필요/.test(warn));
  check('다시 연결 opens claude.ai connectors (Google/Slack login)', (await p.getAttribute('#conn-warn a', 'href')) === 'https://claude.ai/customize/connectors' && (await p.getAttribute('#conn-warn a', 'target')) === '_blank');
  check('header 연결 dot turns red', /bad/.test(await p.getAttribute('#conn-dot', 'class')));
  await p.click('#conn-btn'); await p.waitForTimeout(300);
  const dlg = await p.textContent('.dialog');
  check('connection manager lists Gmail, Calendar, Slack, Shine AI', /Gmail/.test(dlg) && /Google 캘린더/.test(dlg) && /Slack/.test(dlg) && /Shine AI/.test(dlg));
  check('Gmail connected, Calendar needs login, Slack not connected', /연결됨/.test(dlg) && /다시 로그인 필요/.test(dlg) && /Slack 연결하기/.test(dlg));
  await p.screenshot({ path: path.join(out, 'conn-dialog.png') });
  // user logs in again in the other tab, comes back
  await p.evaluate(() => { window.__calAuth = 'connected'; document.querySelector('.dialog [data-act="conn-login"]').addEventListener('click', e => e.preventDefault(), { once: true }); });
  await p.click('.dialog [data-act="conn-login"]');
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(800);
  check('after coming back, Calendar is retried and warning clears', (await p.textContent('#conn-warn')).trim() === '' && (await p.evaluate(() => window.__calls.filter(c => c.startsWith('Google Calendar')).length)) >= 2);
  check('dialog now shows Calendar connected', /Google 캘린더[\s\S]*연결됨/.test(await p.textContent('.dialog')));
  console.log('errors:', errs); await b.close();
})();

// Tests the optional sales feature: settings toggle, deal from quote mail, board moves, linked task, quiet-deal radar.
// Usage: node shine/scripts/sales-test.js <outDir>   (run from repo root, needs Playwright)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2] || require('os').tmpdir();
fs.writeFileSync(path.join(out, 'sales.html'), '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0}[hidden]{display:none!important}</style></head><body>' + fs.readFileSync('shine/app/shine.html', 'utf8') + '</body></html>');
const mail = { checkedDay: '2026-12-01', checkedAt: '2026-12-01T14:00:00Z', me: 'me@ourco.example', seen: {}, results: [
  { id: 'q1', kind: 'reply', priority: 'high', tag: 'quote', why: '12화 더빙 단가 요청', action: '견적 보내기', due: null, area: 'work', subject: 'RFQ: Korean dubbing for 12 episodes', from: 'Buyer Kim', email: 'kim@acme.example', thread: 'q1', url: '#q1', addedAt: '2026-12-01T13:00:00Z' }] };
const deals = [{ id: 'old', company: 'Globex', title: 'Subtitle pilot', stage: 'quote', value: 5000, currency: 'USD', services: ['자막'], contacts: [], domain: 'globex.example', lastTouch: '2026-11-20T10:00:00Z', lastThread: 'g1', nextAction: { title: '견적 후속', date: '2026-11-28' }, createdAt: '2026-11-10T10:00:00Z' }];
(async () => {
  const b = await chromium.launch();
  const check = (l, ok) => console.log((ok ? 'ok  ' : 'FAIL') + ' ' + l);
  const ctx = await b.newContext({ viewport: { width: 1180, height: 1000 }, deviceScaleFactor: 1, timezoneId: 'America/Chicago' });
  await ctx.addInitScript(([M, D]) => {
    if (!localStorage.getItem('hub.items')) { localStorage.setItem('hub.items', '[]'); localStorage.setItem('hub.mail', JSON.stringify(M)); localStorage.setItem('hub.deals', JSON.stringify(D)); }
    const mcp = { listTools: async () => ({ servers: [] }), callTool: async (srv, tool) => tool === 'list_events' ? { payload: { events: [] } } : tool === 'get_thread' ? { payload: { messages: [{ id: 'gm', sender: 'pm@globex.example', subject: 'Subtitle pilot', plaintextBody: 'Thanks for the quote.' }] } } : { payload: { threads: [] } } };
    const sample = Object.assign(async () => ({ text: '' }), { json: async p => /답장 초안/.test(p) ? { body: 'Hi, just following up on our quote.', notes: [] } : [] });
    window.claude = { use: async n => n === 'mcp' ? mcp : n === 'sample' ? sample : null };
  }, [mail, deals]);
  const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-01T15:00:00Z'));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(out, 'sales.html') + '#today'); await p.waitForTimeout(1000);
  check('off by default: no 영업 tab, no 딜 만들기, no radar', !(await p.isVisible('#tab-sales')) && !(await p.$('[data-act="deal-from-mail"]')) && !/후속 필요 딜/.test(await p.textContent('.focus')));
  await p.click('[data-act="settings-open"]'); await p.click('[data-act="set-sales"]'); await p.waitForTimeout(300);
  check('switch turns on', (await p.getAttribute('.switch', 'aria-checked')) === 'true');
  await p.click('[data-act="dlg-close"]'); await p.waitForTimeout(200);
  check('on: 영업 tab appears', await p.isVisible('#tab-sales'));
  check('on: quiet deal radar on main screen (11 days)', /후속 필요 딜/.test(await p.textContent('.focus')) && /Globex/.test(await p.textContent('.focus')) && /11일째/.test(await p.textContent('.focus')));
  await p.click('.mail [data-act="deal-from-mail"]'); await p.waitForTimeout(300);
  check('deal from quote mail is prefilled', (await p.inputValue('#dl-company')) === 'Acme' && (await p.inputValue('#dl-stage')) === 'quote' && (await p.isChecked('.svc-pick input[value="더빙"]')) && (await p.inputValue('#dl-next')) === '견적서 송부' && (await p.inputValue('#dl-contacts')) === 'kim@acme.example');
  await p.fill('#dl-value', '18000'); await p.click('[data-act="deal-save"]'); await p.waitForTimeout(500);
  const items = await p.evaluate(() => JSON.parse(localStorage.getItem('hub.items')));
  check('next action became a task', items.some(i => i.title === 'Acme · 견적서 송부' && i.dealId));
  check('mail button disappears once a deal exists', !(await p.$('.mail [data-act="deal-from-mail"]')));
  await p.goto(p.url().replace('#today', '#sales')); await p.waitForTimeout(600);
  const board = await p.textContent('.board');
  check('board shows both deals in 견적 with value', /Acme/.test(board) && /\$18,000/.test(board) && /Globex/.test(board));
  await p.screenshot({ path: path.join(out, 'sales-board.png') });
  await p.click('.deal:has-text("Acme") [data-act="deal-move"][data-v="nego"]'); await p.waitForTimeout(300);
  check('move to 협상', /Acme/.test(await p.textContent('.col:nth-child(4)')));
  await p.click('.quiet-chip [data-act="deal-followup"]'); await p.waitForTimeout(500);
  check('quiet deal → follow-up draft', /following up/.test(await p.inputValue('#dr-body').catch(() => '')));
  await p.click('[data-act="dlg-close"]');
  await p.click('[data-act="settings-open"]'); await p.click('[data-act="set-sales"]'); await p.click('[data-act="dlg-close"]'); await p.waitForTimeout(300);
  check('off again: tab hidden, sent back to today, data kept', !(await p.isVisible('#tab-sales')) && /#sales|#today/.test(p.url()) && !(await p.$('.board')) && (await p.evaluate(() => JSON.parse(localStorage.getItem('hub.deals')).length)) === 2);
  console.log('errors:', errs); await ctx.close();
  // phone board
  const c2 = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, timezoneId: 'America/Chicago' });
  await c2.addInitScript(([M, D]) => { localStorage.setItem('hub.items', '[]'); localStorage.setItem('hub.mail', JSON.stringify(M)); localStorage.setItem('hub.deals', JSON.stringify(D)); localStorage.setItem('hub.settings', JSON.stringify({ sales: true })); window.claude = { use: async () => null }; }, [mail, deals]);
  const p2 = await c2.newPage(); await p2.goto('file://' + path.join(out, 'sales.html') + '#sales'); await p2.waitForTimeout(800);
  check('phone: board renders without sideways scroll', (await p2.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0 && !!(await p2.$('.board')));
  await p2.screenshot({ path: path.join(out, 'sales-phone.png') });
  await c2.close(); await b.close();
})();

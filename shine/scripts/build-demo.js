#!/usr/bin/env node
// Builds demo/index.html: Shine wrapped as a standalone page with sample data, for opening in any browser.
// No claude.ai runtime is present there, so storage falls back to localStorage and AI / Gmail / Calendar stay off.
// Usage: node scripts/build-demo.js   (run from the shine/ folder)
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app', 'shine.html'), 'utf8');

// Sample data is seeded relative to "today" when the page first opens, so the demo always looks current.
const seed = `(function(){
  try { if (localStorage.getItem('hub.demoSeeded')) return; } catch (e) { return; }
  var pad = function(n){ return String(n).padStart(2, '0'); };
  var day = function(o){ var d = new Date(); d.setDate(d.getDate() + o); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var ago = function(h){ return new Date(Date.now() - h * 3600e3).toISOString(); };
  var T = day(0);
  var items = [
    { id: 'd1', type: 'event', title: 'OTT 파트너 더빙 견적 미팅', priority: 'high', area: 'work', date: T, time: '15:00', endTime: '16:00', status: 'open', org: 'Sample OTT', people: [] },
    { id: 'd2', type: 'event', title: '서울 오피스 화상 미팅', area: 'work', date: T, time: '09:00', endTime: '10:00', status: 'open', people: [] },
    { id: 'd3', type: 'event', title: '팀 싱크', area: 'work', date: T, time: '11:30', endTime: '12:00', status: 'open', people: [] },
    { id: 'd4', type: 'event', title: '아이 픽업', area: 'personal', date: T, time: '17:30', endTime: '18:00', status: 'open', people: [] },
    { id: 'd5', type: 'task', title: '견적 자료 준비', area: 'work', date: T, status: 'open', org: 'Sample OTT', people: [] },
    { id: 'd6', type: 'task', title: '파트너에게 제안서 이메일 전달', area: 'work', date: day(2), status: 'open', people: [] },
    { id: 'd7', type: 'task', title: '계약서 회신', priority: 'high', area: 'work', date: day(-2), status: 'open', people: [] },
    { id: 'd8', type: 'task', title: '가족 생일 선물 사기', area: 'personal', date: day(5), status: 'open', people: [] },
    { id: 'd9', type: 'event', title: '투자사 콜', area: 'work', date: day(2), time: '10:00', endTime: '11:00', status: 'open', people: [] },
    { id: 'd10', type: 'note', title: '웹툰 AI QC 아이디어', area: 'work', date: T, status: 'open', people: [] }
  ];
  var mail = { checkedAt: ago(1), checkedDay: T, me: 'me@company.example', seen: {}, dismissed: [], results: [
    { id: 'm1', kind: 'reply', priority: 'high', tag: 'quote', why: '2027 자막 단가표를 이번 주 안에 요청했어요', action: '단가표 회신하기', due: day(1), area: 'work', subject: 'Subtitling rate card for 2027', from: 'Buyer Kim', email: 'kim@ott.example', url: '#', addedAt: ago(2) },
    { id: 'm2', kind: 'reply', priority: 'high', tag: 'contract', why: '부속합의서 서명 요청이 왔어요', action: '계약서 검토 후 서명', due: day(2), area: 'work', subject: 'Please sign: Localization addendum', from: 'eSign Service', email: 'noreply@sign.example', url: '#', addedAt: ago(3) },
    { id: 'm3', kind: 'followup', priority: 'normal', tag: 'followup', why: '견적을 보냈는데 3일째 답이 없어요', action: '견적 후속 메일', due: null, area: 'work', subject: 'Re: Korean dubbing quote', from: 'Me', email: 'me@company.example', url: '#', addedAt: ago(30) },
    { id: 'm4', kind: 'reply', priority: 'normal', tag: 'inquiry', why: '게임 로컬라이제이션 단어당 단가 문의', action: '서비스 소개 회신', due: null, area: 'work', subject: 'Game localization (JA/KO) pricing', from: 'Game Studio', email: 'lead@game.example', url: '#', addedAt: ago(5) },
    { id: 'm5', kind: 'reply', priority: 'low', tag: 'info', why: '업계 뉴스레터', action: '', due: null, area: 'personal', subject: 'Weekly media newsletter', from: 'Newsletter', email: 'news@media.example', url: '#', addedAt: ago(8) }
  ] };
  var deals = [
    { id: 'g1', company: 'Sample OTT', title: '12화 한국어 더빙', stage: 'quote', value: 18000, currency: 'USD', services: ['더빙'], contacts: [], domain: 'ott.example', lastTouch: ago(24 * 9), nextAction: { title: '견적 후속', date: day(1) }, createdAt: ago(24 * 20) },
    { id: 'g2', company: 'Game Studio', title: 'JA/KO 게임 로컬라이제이션', stage: 'lead', value: 9000, currency: 'USD', services: ['게임'], contacts: [], domain: 'game.example', lastTouch: ago(5), nextAction: { title: '소개 자료 보내기', date: T }, createdAt: ago(24) },
    { id: 'g3', company: 'Webtoon Co', title: '웹툰 영문화 파일럿', stage: 'nego', value: 12000, currency: 'USD', services: ['웹툰'], contacts: [], domain: 'webtoon.example', lastTouch: ago(48), nextAction: { title: '조건 확정 콜', date: day(3) }, createdAt: ago(24 * 30) }
  ];
  localStorage.setItem('hub.items', JSON.stringify(items));
  localStorage.setItem('hub.mail', JSON.stringify(mail));
  localStorage.setItem('hub.deals', JSON.stringify(deals));
  localStorage.setItem('hub.settings', JSON.stringify({ sales: true }));
  localStorage.setItem('hub.demoSeeded', '1');
})();`;

const resetBtn = `<button id="demo-reset" style="position:fixed;right:12px;bottom:12px;z-index:9999;font:600 12px system-ui;padding:8px 12px;border-radius:10px;border:1px solid #8884;background:#fff;color:#15161C;cursor:pointer" title="샘플 데이터로 되돌리기">데모 초기화</button>
<script>document.getElementById('demo-reset').onclick=function(){Object.keys(localStorage).filter(function(k){return k.indexOf('hub.')===0}).forEach(function(k){localStorage.removeItem(k)});location.reload();};</script>`;

const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Shine Demo</title>
<style>body{margin:0}[hidden]{display:none!important}</style>
<script>${seed}</script>
</head><body>
${app}
${resetBtn}
</body></html>
`;
fs.mkdirSync(path.join(root, 'demo'), { recursive: true });
fs.writeFileSync(path.join(root, 'demo', 'index.html'), html);
console.log('demo/index.html written (' + Math.round(html.length / 1024) + ' KB)');

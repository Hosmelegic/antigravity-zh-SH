'use strict';
// 从运行中的 Antigravity 界面里抓取所有可能是 UI 文案的英文字符串
const path = '../injector.js';
const { connect } = require(path);

const PORT = process.argv[2] || '9333';

const EXPR = `(() => {
  const out = new Set();
  const skipTags = new Set(['SCRIPT','STYLE','NOSCRIPT','CODE','PRE','TEXTAREA','KBD','SAMP']);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(n) {
      if (n.nodeType === 1 && skipTags.has(n.tagName)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  let n = walker.currentNode;
  while (n) {
    if (n.nodeType === 3) {
      const t = (n.nodeValue || '').trim();
      if (t && t.length <= 90 && /[A-Za-z]/.test(t) && !/^[\\d\\s.%:+-]+$/.test(t)) out.add(t);
    } else if (n.nodeType === 1) {
      for (const a of ['title','placeholder','aria-label','alt']) {
        const v = n.getAttribute && n.getAttribute(a);
        if (v) { const t = v.trim(); if (t && t.length <= 90 && /[A-Za-z]/.test(t)) out.add(t); }
      }
    }
    n = walker.nextNode();
  }
  return JSON.stringify([...out]);
})()`;

(async () => {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
  const hubs = list.filter(t => /^https?:\/\/(127\.0\.0\.1|localhost)/.test(t.url || ''));
  console.log('界面目标数:', hubs.length, hubs.map(h => h.url).join(', '));
  if (!hubs.length) process.exit(1);

  const seen = new Set();
  for (const t of hubs) {
    const { ws, send } = await connect(t.webSocketDebuggerUrl);
    const r = await send('Runtime.evaluate', { expression: EXPR, returnByValue: true });
    let arr = [];
    try { arr = JSON.parse(r.result.value); } catch { }
    for (const s of arr) seen.add(s);
    ws.close();
  }
  const all = [...seen].sort();
  console.log('唯一字符串数:', all.length);
  console.log('---BEGIN---');
  for (const s of all) console.log(s);
  process.exit(0);
})().catch(e => { console.error('失败:', e.message); process.exit(1); });

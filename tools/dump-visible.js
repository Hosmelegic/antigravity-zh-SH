'use strict';
// 只抓"当前屏幕上真正可见"的英文文案（排除 aria-label、可见性为 0 的元素）
const mod = require('../injector.js');

const PORT = process.argv[2] || '9333';

const EXPR = `(() => {
  const out = new Set();
  const skipTags = new Set(['SCRIPT','STYLE','NOSCRIPT','CODE','PRE','TEXTAREA','KBD','SAMP']);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      let el = n.parentElement;
      if (!el) return NodeFilter.FILTER_REJECT;
      if (skipTags.has(el.tagName)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  let n = walker.currentNode;
  while (n) {
    const el = n.parentElement;
    const t = (n.nodeValue || '').trim();
    if (el && t && t.length <= 90 && /[A-Za-z]/.test(t)) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const visible = r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.opacity !== '0' && el.offsetParent !== null;
      if (visible) out.add(t);
    }
    n = walker.nextNode();
  }
  return JSON.stringify([...out].sort());
})()`;

(async () => {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
  const hubs = list.filter(t => /^https?:\/\/(127\.0\.0\.1|localhost)/.test(t.url || '') && t.webSocketDebuggerUrl);
  if (!hubs.length) { console.log('没有界面目标'); process.exit(1); }
  const seen = new Set();
  for (const t of hubs) {
    const { ws, send } = await mod.connect(t.webSocketDebuggerUrl);
    const r = await send('Runtime.evaluate', { expression: EXPR, returnByValue: true });
    try { for (const s of JSON.parse(r.result.value)) seen.add(s); } catch { }
    ws.close();
  }
  console.log('可见英文条目:', seen.size);
  console.log('---BEGIN---');
  for (const s of [...seen].sort()) console.log(s);
  process.exit(0);
})().catch(e => { console.error('失败:', e.message); process.exit(1); });

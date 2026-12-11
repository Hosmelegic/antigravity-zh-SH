'use strict';
// 抓取当前页面所有可见英文文本，并按"像不像介绍句"分类
const mod = require('../injector.js');
const PORT = process.argv[2] || '9333';

const EXPR = `(() => {
  const out = new Map();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
  let n = w.currentNode;
  while (n) {
    const t = (n.nodeValue || '').trim();
    if (t && /[A-Za-z]/.test(t) && t.length <= 260) {
      const el = n.parentElement;
      if (el) {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && el.offsetParent !== null) {
          if (!out.has(t)) out.set(t, 0);
          out.set(t, out.get(t) + 1);
        }
      }
    }
    n = w.nextNode();
  }
  return JSON.stringify([...out.keys()].sort());
})()`;

(async () => {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
  const hubs = list.filter(t => /^https?:\/\/(127\.0\.0\.1|localhost)/.test(t.url || '') && t.webSocketDebuggerUrl);
  if (!hubs.length) { console.log('无界面目标'); process.exit(1); }
  const { ws, send } = await mod.connect(hubs[0].webSocketDebuggerUrl);
  const r = await send('Runtime.evaluate', { expression: EXPR, returnByValue: true });
  let arr = [];
  try { arr = JSON.parse(r.result.value); } catch { }
  ws.close();

  const isChinese = s => /[\u4e00-\u9fa5]/.test(s);
  const looksDesc = s => s.length > 30 && /[a-z]/.test(s) && /\s/.test(s);
  const descs = arr.filter(s => !isChinese(s) && looksDesc(s));
  const short = arr.filter(s => !isChinese(s) && !looksDesc(s));

  console.log('=== 候选介绍句 (' + descs.length + ') ===');
  for (const s of descs) console.log(JSON.stringify(s));
  console.log('');
  console.log('=== 短词/名称 (' + short.length + ') ===');
  for (const s of short) console.log(JSON.stringify(s));
  process.exit(0);
})().catch(e => { console.error('失败:', e.message); process.exit(1); });

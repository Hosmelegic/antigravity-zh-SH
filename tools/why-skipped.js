'use strict';
// 诊断：找出指定文案为什么没被翻译（检查祖先链与跳过规则命中情况）
const mod = require('../injector.js');
const PORT = process.argv[2] || '9333';
const TARGETS = process.argv.slice(3);

const EXPR = `(() => {
  const targets = __TARGETS__;
  const SKIP_SELECTOR = ['[contenteditable="true"]','.monaco-editor','[data-zh-skip]','[role="log"]','[class*="markdown"]','[class*="prose"]','[class*="transcript"]'].join(',');
  const found = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
  let n = walker.currentNode;
  while (n) {
    const t = (n.nodeValue || '').trim();
    if (targets.includes(t)) {
      const chain = [];
      let el = n.parentElement;
      let depth = 0;
      let hit = null;
      while (el && depth < 12) {
        chain.push(el.tagName + (el.className && typeof el.className === 'string' ? '.' + el.className.split(/\\s+/).slice(0,2).join('.') : ''));
        if (!hit && el.matches && el.matches(SKIP_SELECTOR)) hit = el.tagName + '.' + (typeof el.className === 'string' ? el.className : '');
        el = el.parentElement; depth++;
      }
      found.push({ text: t, hit: hit, chain: chain.join(' < ') });
    }
    n = walker.nextNode();
  }
  return JSON.stringify(found);
})()`.replace('__TARGETS__', JSON.stringify(TARGETS));

(async () => {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
  const hubs = list.filter(t => /^https?:\/\/(127\.0\.0\.1|localhost)/.test(t.url || '') && t.webSocketDebuggerUrl);
  if (!hubs.length) { console.log('无界面目标'); process.exit(1); }
  const { ws, send } = await mod.connect(hubs[0].webSocketDebuggerUrl);
  const r = await send('Runtime.evaluate', { expression: EXPR, returnByValue: true });
  let arr = [];
  try { arr = JSON.parse(r.result.value); } catch (e) { console.log('解析失败', r.result); }
  console.log('命中节点数:', arr.length);
  for (const a of arr) {
    console.log('---');
    console.log('text :', a.text);
    console.log('skip :', a.hit || '(未被跳过)');
    console.log('chain:', a.chain);
  }
  process.exit(0);
})().catch(e => { console.error('失败:', e.message); process.exit(1); });

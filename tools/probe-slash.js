'use strict';
// 打开斜杠命令面板并检查其中文案是否被翻译（验证完会把输入清掉）
const mod = require('../injector.js');
const PORT = process.argv[2] || '9333';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
  const hubs = list.filter(t => /^https?:\/\/(127\.0\.0\.1|localhost)/.test(t.url || '') && t.webSocketDebuggerUrl);
  if (!hubs.length) { console.log('无界面目标'); process.exit(1); }
  const { ws, send } = await mod.connect(hubs[0].webSocketDebuggerUrl);

  // 1) 聚焦输入框
  const focus = await send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.querySelector('[contenteditable="true"]');
      if (!el) return 'no-editor';
      el.focus();
      return 'focused';
    })()`, returnByValue: true
  });
  console.log('聚焦结果:', focus.result && focus.result.value);
  if (!focus.result || focus.result.value !== 'focused') { process.exit(1); }

  // 2) 输入 "/"
  await send('Input.insertText', { text: '/' });
  await sleep(900);

  // 3) 抓取可见文案
  const dump = await send('Runtime.evaluate', {
    expression: `(() => {
      const out = new Set();
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
      let n = w.currentNode;
      while (n) {
        const t = (n.nodeValue || '').trim();
        if (t && /[A-Za-z]/.test(t) && t.length < 90) {
          const el = n.parentElement;
          if (el) {
            const r = el.getBoundingClientRect();
            if (r.width > 1 && r.height > 1) out.add(t);
          }
        }
        n = w.nextNode();
      }
      return JSON.stringify([...out].sort());
    })()`, returnByValue: true
  });
  let arr = [];
  try { arr = JSON.parse(dump.result.value); } catch { }
  console.log('可见含英文条目:', arr.length);
  for (const s of arr) console.log('  ' + s);

  // 4) 清理输入的 "/"
  await send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.querySelector('[contenteditable="true"]');
      if (el) { el.focus(); document.execCommand('selectAll'); document.execCommand('delete'); }
      return 'cleared';
    })()`, returnByValue: true
  });

  ws.close();
  process.exit(0);
})().catch(e => { console.error('失败:', e.message); process.exit(1); });

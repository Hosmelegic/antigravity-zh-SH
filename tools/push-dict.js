'use strict';
// 把最新的 dict.zh-CN.json 热推送到正在运行的界面（不需要重启应用）
const mod = require('../injector.js');

(async () => {
  const port = process.argv[2] || '9333';
  const dict = mod.loadDict();
  const src = mod.buildTranslator(dict);
  console.log('词表条目:', Object.keys(dict).length);

  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
  const hubs = list.filter(t => /^https?:\/\/(127\.0\.0\.1|localhost)/.test(t.url || '') && t.webSocketDebuggerUrl);
  if (!hubs.length) {
    console.log('没有找到界面目标');
    process.exit(1);
  }

  for (const t of hubs) {
    const { ws, send } = await mod.connect(t.webSocketDebuggerUrl);
    const r = await send('Runtime.evaluate', { expression: src, returnByValue: true });
    console.log('推送结果:', r.result && r.result.value, '->', String(t.url).slice(0, 60));
    ws.close();
  }
  process.exit(0);
})().catch(e => { console.error('失败:', e.message); process.exit(1); });

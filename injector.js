#!/usr/bin/env node
'use strict';
/**
 * Antigravity 界面汉化注入器（不改任何程序文件）
 *
 * 原理：Antigravity 是 Electron 应用，界面是本地 HTTPS 页面。
 * 用 --remote-debugging-port 启动后，本脚本通过 Chrome DevTools Protocol
 * 连上页面，注入一段「英文 -> 中文」的文本替换层（含 MutationObserver，
 * 动态出现的文案也会被翻译）。
 *
 * 用法：
 *   node agy-zh.js                 正常注入
 *   node agy-zh.js --dump-script   只打印注入脚本（调试用）
 *   AGY_DEBUG_PORT=9223 node agy-zh.js   指定端口
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PORT = Number(process.env.AGY_DEBUG_PORT || 9222);
const LOG_FILE = path.join(__dirname, 'injector.log');
const log = (...a) => {
  const line = `[${new Date().toISOString()}] ` + a.join(' ');
  console.log(line);
  try { fs.appendFileSync(LOG_FILE, line + '\n'); } catch { /* 写不了日志不致命 */ }
};
function appIsRunning() {
  try {
    const r = spawnSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/NH'], { encoding: 'utf8' });
    return /Antigravity\.exe/i.test(r.stdout || '');
  } catch { return false; }
}

// ---------- 词表 ----------
function loadDict() {
  const p = path.join(__dirname, 'dict.zh-CN.json');
  let raw;
  try {
    raw = fs.readFileSync(p, 'utf8');
  } catch (e) {
    console.error('读不到词表文件:', p);
    process.exit(1);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    console.error('词表 JSON 格式错误:', e.message);
    process.exit(1);
  }
  const out = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
      out[k] = v;
    }
  }
  return out;
}

// ---------- 注入到页面的脚本 ----------
function buildTranslator(dict) {
  const tpl = String.raw`
(() => {
  const DICT = __DICT__;

  // 带变量的动态文案
  const RULES = [
    [/^Error ID:\s*(.+)$/, m => '错误 ID：' + m[1]],
    [/^(\d+)\/(\d+) steps$/, m => m[1] + '/' + m[2] + ' 步'],
    [/^Waiting for (\d+)m timer, (\d+)m left$/, m => '等待 ' + m[1] + ' 分钟计时器，还剩 ' + m[2] + ' 分钟'],
    [/^(\d+)m timer$/, m => m[1] + ' 分钟计时器'],
    [/^(\d+)m left$/, m => '还剩 ' + m[1] + ' 分钟'],
    [/^Waiting for (.+?) timer, (.+?) left$/, m => '等待 ' + zhDuration(m[1]) + '计时器，还剩 ' + zhDuration(m[2])],
    [/^(\d+) files? changed$/, m => m[1] + ' 个文件已修改'],
    [/^You have used some of your 5-hour limit, it will fully refresh in (.+)\.$/i,
      m => '你已使用部分 5 小时额度，将在 ' + zhDuration(m[1]) + ' 后完全重置。'],
    [/^You have used some of your weekly limit, it will fully refresh in (.+)\.$/i,
      m => '你已使用部分每周额度，将在 ' + zhDuration(m[1]) + ' 后完全重置。'],
    [/^Your plan: (.+)$/, m => {
      const d = window.__agyZhDict || DICT;
      return '当前方案：' + (d[m[1]] || m[1]);
    }],
    [/^Updated (.+)$/, m => {
      const d = window.__agyZhDict || DICT;
      return '更新于 ' + (d[m[1]] || m[1]);
    }],
    [/^Created (.+)$/, m => {
      const d = window.__agyZhDict || DICT;
      return '创建于 ' + (d[m[1]] || m[1]);
    }],
    [/^(\d+)d$/, m => m[1] + ' 天'],
    [/^(\d+)h$/, m => m[1] + ' 小时'],
    [/^(\d+)m$/, m => m[1] + ' 分钟'],
    [/^See (\d+) more$/, m => '展开另外 ' + m[1] + ' 项'],
    [/^See more$/, () => '查看更多'],
    [/^Used for: (.+)$/, m => '用于：' + m[1]],
    [/^Domains: (.+)$/, m => '域名：' + m[1]],
    [/^Good to see you, (.+?)\.\s*What's next\?$/i, m => '很高兴见到你，' + m[1] + '。接下来做什么？'],
    [/^Good to see you, (.+)$/i, m => '很高兴见到你，' + m[1]],
    [/^(\d+) days?$/, m => m[1] + ' 天'],
    [/^欢迎回来，(.+?)\.\s*Where should we pick up\?$/, m => '欢迎回来，' + m[1] + '。从哪里开始？'],
    [/^Welcome back, (.+?)\.\s*(.*)$/, m => {
      const tail = m[2] ? ((window.__agyZhDict || DICT)[m[2]] || m[2]) : '';
      return '欢迎回来，' + m[1] + '。' + (tail ? ' ' + tail : '');
    }],
    [/^Welcome back, (.+)$/, m => '欢迎回来，' + m[1]],
    [/^Your plan's baseline quota will refresh on (\d{4}\/\d{1,2}\/\d{1,2} \d{1,2}:\d{2}:\d{2})\.\s*Free users and Google AI Plus users receive the minimum base limits on Antigravity\.\s*You can upgrade to Google AI Pro or above to receive higher rate limits\.\s*(See plans\.?)?$/i,
      m => '你所在方案的基准额度将于 ' + m[1] + ' 重置。免费用户和 Google AI Plus 用户在 Antigravity 享有最低基础额度；升级到 Google AI Pro 及以上可获得更高速率限制。' + (m[2] ? ' 查看方案。' : '')],
    [/^Your plan's baseline quota will refresh on (\d{4}\/\d{1,2}\/\d{1,2} \d{1,2}:\d{2}:\d{2})\.\s*(.*)$/i,
      m => {
        const d = window.__agyZhDict || DICT;
        const raw = (m[2] || '').trim();
        const tail = raw ? (d[raw] || d[raw.replace(/\.$/, '')] || raw) : '';
        return '你所在方案的基准额度将于 ' + m[1] + ' 重置。' + (tail ? ' ' + tail : '');
      }],
    [/^Show (\d+) breakdowns?$/, m => '展开 ' + m[1] + ' 项明细'],
    [/^· Exited with code (\d+)$/, m => '· 退出码 ' + m[1]],
    [/^Analyzing (.+)$/, m => '正在分析 ' + m[1]],
    [/^([\d,]+) \/ ([\d,]+) tokens \(([\d.]+)%\)$/, m => m[1] + ' / ' + m[2] + ' tokens（' + m[3] + '%）'],
    [/^(.+?) \(([\d,]+)\s+tokens\) ([\d.]+)%$/, m => {
      const inner = (window.__agyZhDict || DICT)[m[1]] || m[1];
      return inner + '（' + m[2] + ' tokens）' + m[3] + '%';
    }],
    [/^Add shortcut for (.+)$/, m => '为「' + m[1] + '」添加快捷键'],
    [/^(\d+)m (\d+)s$/, m => m[1] + ' 分 ' + m[2] + ' 秒'],
    [/^Worked for (\d+)m (\d+)s$/, m => '工作了 ' + m[1] + ' 分 ' + m[2] + ' 秒'],
    [/^Worked for (\d+)m$/, m => '工作了 ' + m[1] + ' 分钟'],
    [/^Worked for (\d+)s$/, m => '工作了 ' + m[1] + ' 秒'],
    [/^(\d+)m$/, m => m[1] + ' 分钟'],
    [/^(\d+)s$/, m => m[1] + ' 秒'],
    [/^Turn (\d+) of (\d+)$/, m => '第 ' + m[1] + ' 轮，共 ' + m[2] + ' 轮'],
    [/^Load older messages, showing (\d+) of (\d+)$/, m => '加载更早的消息（已显示 ' + m[1] + ' / ' + m[2] + '）'],
    [/^Conversation: (.+)$/, m => '对话：' + m[1]],
    [/^(\d+)\s*(?:m|min|mins|minute|minutes)\s+ago$/i, m => m[1] + ' 分钟前'],
    [/^(\d+)\s*(?:h|hr|hrs|hour|hours)\s+ago$/i, m => m[1] + ' 小时前'],
    [/^(\d+)\s*(?:d|day|days)\s+ago$/i, m => m[1] + ' 天前'],
    [/^(\d+)\s*(?:s|sec|secs|second|seconds)\s+ago$/i, m => m[1] + ' 秒前'],
    [/^just now$/i, () => '刚刚'],
    [/^(\d+)%\s*left$/i, m => '剩余 ' + m[1] + '%'],
    [/^Weekly limit, resets in (.+)$/i, m => '每周限额，' + m[1] + ' 后重置'],
    [/^You have used some of your weekly limit, it will fully refresh in (.+)\.$/i, m => '你已使用部分每周额度，将在 ' + m[1] + ' 后完全重置。'],
    [/^Background Tasks\s*(\d+)$/i, m => '后台任务 ' + m[1]],
    [/^(\d+)\s+days?,\s+(\d+)\s+hours?$/i, m => m[1] + ' 天 ' + m[2] + ' 小时'],
    [/^Task failed$/i, () => '任务失败'],
    [/^Task completed$/i, () => '任务完成']
  ];

  // 英文时长 -> 中文（"6 days, 20 hours" => "6 天 20 小时"）
  function zhDuration(input) {
    const t = String(input == null ? '' : input).trim();
    const map = [
      [/^(\d+)\s+days?,\s+(\d+)\s+hours?$/i, m => m[1] + ' 天 ' + m[2] + ' 小时'],
      [/^(\d+)\s+hours?,\s+(\d+)\s+minutes?$/i, m => m[1] + ' 小时 ' + m[2] + ' 分钟'],
      [/^(\d+)\s+minutes?,\s+(\d+)\s+seconds?$/i, m => m[1] + ' 分钟 ' + m[2] + ' 秒'],
      [/^(\d+)\s+days?$/i, m => m[1] + ' 天'],
      [/^(\d+)\s+hours?$/i, m => m[1] + ' 小时'],
      [/^(\d+)\s+minutes?$/i, m => m[1] + ' 分钟'],
      [/^(\d+)\s+seconds?$/i, m => m[1] + ' 秒'],
      [/^(\d+)\s+weeks?$/i, m => m[1] + ' 周']
    ];
    for (const [re, fn] of map) {
      const mm = t.match(re);
      if (mm) return fn(mm);
    }
    return t;
  }

  window.__agyZhDict = DICT;
  window.__agyZhRules = RULES;

  const VER = __VER__;
  if (window.__agyZhVer === VER && typeof window.__agyZhWalk === 'function') {
    // 先把之前改过的节点还原成英文，再按新词表重扫（保证删词/改词能生效）
    try { restoreAll(); } catch (e) {}
    try { window.__agyZhWalk(); } catch (e) {}
    return 'updated';
  }
  if (window.__agyZhObserver) {
    try { window.__agyZhObserver.disconnect(); } catch (e) {}
  }
  try { restoreAll(); } catch (e) {}
  window.__agyZhVer = VER;
  window.__agyZhInstalled = true;

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'KBD', 'SAMP']);
  // 只在「真正的聊天记录容器」上跳过；类名匹配范围收窄，避免误伤菜单/弹层
  const SKIP_SELECTOR = '[data-zh-skip],[role="log"]';
  // 菜单/弹层：即使位于 contenteditable 内部也要翻译（斜杠命令面板就是这种情况）
  const MENU_SELECTOR = '[role="listbox"],[role="menu"],[role="option"],[role="dialog"],[role="tooltip"],[role="combobox"]';

  let pkDict = null;
  let pkList = null;
  function prefixKeys(d) {
    if (pkDict === d && pkList) return pkList;
    pkDict = d;
    pkList = Object.keys(d).filter(k => k.length >= 40).sort((a, b) => b.length - a.length);
    return pkList;
  }

  function lookup(text) {
    const d = window.__agyZhDict || DICT;
    const direct = d[text];
    if (direct !== undefined) return direct;
    const rules = window.__agyZhRules || RULES;
    for (const [re, fn] of rules) {
      const m = text.match(re);
      if (m) {
        const viaRule = fn(m);
        if (viaRule !== text) return viaRule;
      }
    }
    // 长文本前缀匹配：技能描述在界面上会被截断，只翻了可见的开头部分
    if (text.length > 40) {
      for (const k of prefixKeys(d)) {
        if (text.startsWith(k)) {
          const tail = text.slice(k.length);
          return d[k] + tail;
        }
      }
    }
    return null;
  }

  function skipNode(node) {
    let el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return true;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.closest && el.closest(SKIP_SELECTOR)) return true;
    // 输入框本体跳过（避免改到用户正在输入的文字），但它内部弹出的菜单要翻
    if (el.closest && el.closest('[contenteditable="true"]')) {
      if (!el.closest(MENU_SELECTOR) && !el.closest('.monaco-editor')) return true;
    }
    return false;
  }

  const store = (window.__agyZhOriginals = window.__agyZhOriginals || new Map());
  function restoreAll() {
    for (const [n, original] of store) {
      if (!n.isConnected) { store.delete(n); continue; }
      // 只还原文本节点；元素节点一律不碰（改动元素 textContent 会破坏 React 结构）
      if (n.nodeType === 3 && n.nodeValue !== original) n.nodeValue = original;
    }
  }
  window.__agyZhRestore = restoreAll;

  // 短词若处在句子里（前后带空格、且同级还有别的文本），不翻——避免"Add your xxx"被翻成"添加 your xxx"
  function inSentence(node) {
    const p = node.parentElement;
    if (!p) return false;
    let s = node.previousSibling;
    while (s) {
      if (s.nodeType === 3 && s.nodeValue && s.nodeValue.trim()) return true;
      s = s.previousSibling;
    }
    s = node.nextSibling;
    while (s) {
      if (s.nodeType === 3 && s.nodeValue && s.nodeValue.trim()) return true;
      s = s.nextSibling;
    }
    return false;
  }

  function applyText(node) {
    if (!node || node.nodeType !== 3) return;
    if (skipNode(node)) return;
    const raw = node.nodeValue;
    if (!raw) return;
    const core = raw.trim();
    if (!core) return;
    const out = lookup(core);
    if (out === null || out === core) return;
    // 句内片段保护：短词 + 前后有空白 + 同级还有文本 => 判定为句子的一部分，跳过
    // 例外：以冒号结尾的是标签（如 "Error ID:"），应当翻译
    if (core.length <= 12 && !core.endsWith(':') && (/^\s/.test(raw) || /\s$/.test(raw)) && inSentence(node)) return;
    const lead = raw.slice(0, raw.indexOf(core));
    const tail = raw.slice(raw.indexOf(core) + core.length);
    if (!store.has(node)) store.set(node, raw);
    node.nodeValue = lead + out + tail;
  }

  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];

  function applyAttrs(el) {
    if (!el || el.nodeType !== 1) return;
    if (SKIP_TAGS.has(el.tagName)) return;
    if (el.closest && el.closest('[data-zh-skip]')) return;
    for (const a of ATTRS) {
      const v = el.getAttribute && el.getAttribute(a);
      if (!v) continue;
      const core = v.trim();
      if (!core) continue;
      const out = lookup(core);
      if (out !== null && out !== core) el.setAttribute(a, out);
    }
  }

  // 拆分句的整句替换：句子被 <a>/<b> 拆成多段时，只重排文本节点，绝不删除元素
  function applySplitSentence(el) {
    if (!el || el.nodeType !== 1) return;
    if (!/^(P|DIV|SPAN|LI|LABEL|TD)$/.test(el.tagName)) return;
    const kidCount = el.children ? el.children.length : 0;
    if (kidCount === 0 || kidCount > 4) return;
    const txt = (el.textContent || '').trim();
    if (txt.length < 20 || txt.length > 240) return;
    if (el.querySelector && el.querySelector('button,input,textarea,svg,img,code,pre,select')) return;
    const out = lookup(txt);
    if (!out || out === txt) return;

    const tNodes = [];
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    let n = w.currentNode;
    while (n) {
      if ((n.nodeValue || '').trim()) tNodes.push(n);
      n = w.nextNode();
    }
    if (tNodes.length < 2) return;

    for (let i = 1; i < tNodes.length; i++) {
      if (!store.has(tNodes[i])) store.set(tNodes[i], tNodes[i].nodeValue);
      tNodes[i].nodeValue = '';
    }
    const first = tNodes[0];
    if (!store.has(first)) store.set(first, first.nodeValue);
    first.nodeValue = out;
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { applyText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) {
      if (SKIP_TAGS.has(root.tagName)) return;
      applyAttrs(root);
      applySplitSentence(root);
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode(n) {
        if (n.nodeType === 1 && SKIP_TAGS.has(n.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n = walker.currentNode;
    while (n) {
      if (n.nodeType === 3) applyText(n);
      else if (n.nodeType === 1) { applyAttrs(n); applySplitSentence(n); }
      n = walker.nextNode();
    }
  }

  const observer = new MutationObserver(records => {
    try {
      for (const r of records) {
        if (r.type === 'characterData') {
          applyText(r.target);
        } else if (r.type === 'childList') {
          for (const n of r.addedNodes) {
            if (n.nodeType === 3) applyText(n);
            else if (n.nodeType === 1) walk(n);
          }
        } else if (r.type === 'attributes') {
          applyAttrs(r.target);
        }
      }
    } catch (e) { /* 任何异常都不能影响页面本身 */ }
  });

  function start() {
    const safeWalk = () => {
      try { walk(document.body); } catch (e) { /* 忽略 */ }
    };
    window.__agyZhWalk = safeWalk;
    window.__agyZhObserver = observer;
    safeWalk();
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
    for (const delay of [300, 1000, 2500, 5000]) {
      setTimeout(() => walk(document.body), delay);
    }
    window.addEventListener('hashchange', () => setTimeout(() => walk(document.body), 300));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  return 'installed';
})();
`;
  let body = tpl.replace('__DICT__', JSON.stringify(dict, null, 0));
  // 版本号只取模板（不含词表），这样只改词表时走热更新而不是整体重装
  let h = 0;
  for (let i = 0; i < tpl.length; i++) h = (h * 31 + tpl.charCodeAt(i)) | 0;
  body = body.replace('__VER__', String(h >>> 0));
  return body;
}

// ---------- 极简 CDP 客户端 ----------
function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    let ws;
    try {
      ws = new WebSocket(wsUrl);
    } catch (e) {
      reject(e);
      return;
    }
    const pending = new Map();
    let seq = 0;
    const timer = setTimeout(() => reject(new Error('WebSocket 连接超时')), 8000);

    ws.addEventListener('open', () => {
      clearTimeout(timer);
      const send = (method, params = {}) =>
        new Promise((res, rej) => {
          const id = ++seq;
          pending.set(id, { res, rej });
          ws.send(JSON.stringify({ id, method, params }));
        });
      resolve({ ws, send });
    });

    ws.addEventListener('message', ev => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });

    ws.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('WebSocket 连接失败'));
    });
  });
}

async function listTargets() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

const isHub = t =>
  typeof t.url === 'string' &&
  /^(https?:\/\/)(127\.0\.0\.1|localhost)/.test(t.url) &&
  !!t.webSocketDebuggerUrl;

async function main() {
  const dict = loadDict();
  const translator = buildTranslator(dict);

  if (process.argv.includes('--dump-script')) {
    process.stdout.write(translator);
    return;
  }

  console.log(`词表条目: ${Object.keys(dict).length}`);
  console.log(`连接调试端口 127.0.0.1:${PORT} ...`);

  const injected = new Set();
  const senders = new Map();
  const regIds = new Map();
  let lastError = '';
  let announced = false;
  let firstScan = false;
  let missCount = 0;
  let totalMiss = 0;
  const startedAt = Date.now();

  async function tick() {
    // 兜底：启动后 2 分钟内始终连不上界面，就不再傻等，直接退出
    if (!announced && Date.now() - startedAt > 120000) {
      log('两分钟内没有连接到 Antigravity 界面，注入器退出。');
      process.exit(0);
    }
    let targets;
    try {
      targets = await listTargets();
      lastError = '';
      missCount = 0;
      totalMiss = 0;
    } catch (e) {
      lastError = e.message;
      missCount += 1;
      totalMiss += 1;
      // 端口暂时不通：只要应用还在运行就继续等（应用重启后可以自动恢复）
      if (announced && missCount > 15) {
        if (appIsRunning() && totalMiss < 300) {
          missCount = 0;
        } else {
          log('Antigravity 已关闭或调试端口长期不可用，注入器退出。');
          process.exit(0);
        }
      }
      return;
    }
    const hubs = targets.filter(isHub);

    if (!firstScan) {
      firstScan = true;
      try {
        const vres = await fetch(`http://127.0.0.1:${PORT}/json/version`, { signal: AbortSignal.timeout(4000) });
        const v = await vres.json();
        console.log('端口返回的浏览器标识:', v.Browser || '(未提供)');
      } catch { /* 忽略 */ }
      if (!hubs.length) {
        console.log(`端口 ${PORT} 上有 ${targets.length} 个调试目标，但没有 Antigravity 界面：`);
        for (const t of targets.slice(0, 6)) {
          console.log(`  - [${t.type}] ${String(t.url).slice(0, 90)}`);
        }
        console.log('如果上面是 youtube/edge/chrome 之类，说明这个端口被别的浏览器占了。');
      }
    }

    if (!announced && hubs.length) {
      announced = true;
      console.log(`找到 ${hubs.length} 个界面进程，开始注入。`);
    }
    for (const t of hubs) {
      if (injected.has(t.id)) continue;
      try {
        const { ws, send } = await connect(t.webSocketDebuggerUrl);
        await send('Page.enable').catch(() => {});
        await send('Runtime.enable').catch(() => {});
        // 刷新后依然生效（记住 identifier，方便以后替换旧注册）
        const reg = await send('Page.addScriptToEvaluateOnNewDocument', { source: translator }).catch(() => null);
        if (reg && reg.identifier) regIds.set(t.id, reg.identifier);
        const r = await send('Runtime.evaluate', { expression: translator, returnByValue: true }).catch(() => null);
        injected.add(t.id);
        senders.set(t.id, send);
        const ok = r && r.result ? r.result.value : 'unknown';
        console.log(`已注入: ${t.url}  (${ok})`);
        ws.addEventListener('close', () => {
          injected.delete(t.id);
          senders.delete(t.id);
        });
      } catch (e) {
        console.log(`注入失败: ${e.message}`);
      }
    }
  }

  await tick();
  const iv = setInterval(tick, 2000);

  // 词表热更新：改了 zh-dict.json，正在跑的界面会立即生效，不用重启
  const dictPath = path.join(__dirname, 'dict.zh-CN.json');
  let rebuildTimer = null;
  try {
    fs.watch(dictPath, () => {
      clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(async () => {
        let fresh;
        try {
          fresh = buildTranslator(loadDict());
        } catch (e) {
          console.log('词表重载失败: ' + e.message);
          return;
        }
        let n = 0;
        for (const [tid, send] of senders) {
          try {
            // 先替换"刷新时自动执行"的注册，避免刷新后被旧规则覆盖
            const oldId = regIds.get(tid);
            if (oldId) {
              await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: oldId }).catch(() => {});
            }
            const reg = await send('Page.addScriptToEvaluateOnNewDocument', { source: fresh }).catch(() => null);
            if (reg && reg.identifier) regIds.set(tid, reg.identifier);
            await send('Runtime.evaluate', { expression: fresh, returnByValue: true });
            n += 1;
          } catch { /* 目标可能已消失 */ }
        }
        console.log(`词表已热更新，应用到 ${n} 个界面。`);
      }, 400);
    });
  } catch { /* 没有 watch 也不影响主流程 */ }

  setTimeout(() => {
    if (!announced) {
      console.log('');
      console.log('没有检测到 Antigravity 界面。请确认：');
      console.log(`  1) Antigravity 是用 --remote-debugging-port=${PORT} 启动的`);
      console.log('  2) 窗口已经打开（不是退到后台）');
      console.log('  3) 这个端口没有被 Edge / Chrome 等其它浏览器占用');
      console.log(lastError ? `  最后一次错误: ${lastError}` : '');
    }
  }, 12000);

  process.on('SIGINT', () => { log('收到 SIGINT，退出'); clearInterval(iv); process.exit(0); });
  process.on('SIGTERM', () => { log('收到 SIGTERM，退出'); clearInterval(iv); process.exit(0); });
  process.on('SIGHUP', () => { log('收到 SIGHUP，退出'); clearInterval(iv); process.exit(0); });
  process.on('uncaughtException', e => { log('未捕获异常: ' + (e && e.stack || e)); });
  process.on('unhandledRejection', e => { log('未处理的 Promise 拒绝: ' + (e && e.stack || e)); });

  try {
    fs.writeFileSync(path.join(__dirname, 'injector.pid'), String(process.pid), 'utf8');
  } catch { /* 无妨 */ }
}

if (require.main === module) {
  main().catch(e => {
    console.error('运行失败:', e.message);
    process.exit(1);
  });
}

module.exports = { buildTranslator, loadDict, connect };

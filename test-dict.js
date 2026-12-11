'use strict';
// 离线校验：不启动 Antigravity，用最小假 DOM 验证「词表 + 注入脚本」的替换逻辑
const { buildTranslator, loadDict } = require('./injector.js');

const dict = loadDict();
const src = buildTranslator(dict);
console.log('词表条目数:', Object.keys(dict).length);

function makeEl(attrs) {
  const el = {
    nodeType: 1,
    tagName: 'BUTTON',
    attrs: Object.assign({}, attrs || {}),
    closest: () => null,
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = v; }
  };
  return el;
}
function makeText(v, parent) {
  return { nodeType: 3, nodeValue: v, parentElement: parent };
}

const body = makeEl();
const t1 = makeText('Settings', body);
const t2 = makeText('  Rename  ', body);
const t3 = makeText('57m ago', body);
const t4 = makeText('Default', body);
const t5 = makeText('一段不该被翻译的中文正文', body);
const t6 = makeText('Uses Chrome DevTools via MCP for efficient debugging, troubleshooting and browser automation. Use when debugging web pages.', body);
const t7 = makeText('Your plan\'s baseline quota will refresh on 2026/12/9 17:44:22. To continue using this model now, enable AI Credit overages.', body);
const btn = makeEl({ title: 'Settings', placeholder: 'Search settings' });

const nodes = [t1, btn, t2, t3, t4, t5, t6, t7];
let i = 0;
const treeWalker = {
  get currentNode() { return nodes[i] || null; },
  nextNode() { i += 1; return nodes[i] || null; }
};

const documentStub = {
  readyState: 'complete',
  body,
  documentElement: body,
  addEventListener() {},
  createTreeWalker() { return treeWalker; }
};
const windowStub = { addEventListener() {} };
const NodeFilterStub = { SHOW_TEXT: 4, SHOW_ELEMENT: 1, FILTER_ACCEPT: 1, FILTER_REJECT: 2 };
const NodeStub = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
class MutationObserverStub { observe() {} }

const fn = new Function(
  'window', 'document', 'NodeFilter', 'MutationObserver', 'Node', 'setTimeout', 'setInterval',
  src
);
fn(windowStub, documentStub, NodeFilterStub, MutationObserverStub, NodeStub, () => 0, () => 0);

const cases = [
  ['纯文本词条', t1.nodeValue, '设置'],
  ['保留首尾空格', t2.nodeValue, '  重命名  '],
  ['动态相对时间', t3.nodeValue, '57 分钟前'],
  ['同名选项', t4.nodeValue, '默认'],
  ['中文正文不动', t5.nodeValue, '一段不该被翻译的中文正文'],
  ['长文本前缀匹配', (t6.nodeValue || '').startsWith('通过 MCP 调用 Chrome DevTools'), true],
  ['配额横幅不吞后文', t7.nodeValue, '你所在方案的基准额度将于 2026/12/9 17:44:22 重置。 若要现在继续使用该模型，请启用 AI 积分超额使用。'],
  ['title 属性', btn.attrs.title, '设置'],
  ['placeholder 属性', btn.attrs.placeholder, '搜索设置']
];

let failed = 0;
for (const [name, got, want] of cases) {
  const ok = got === want;
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(got)}${ok ? '' : ' != ' + JSON.stringify(want)}`);
}
console.log(failed === 0 ? '\n全部通过。' : `\n${failed} 项失败。`);
process.exit(failed === 0 ? 0 : 1);

#!/usr/bin/env node
'use strict';
/**
 * 从本机已安装的 Antigravity 技能包中提取描述文本，用于批量补词表。
 *
 * 用法：
 *   node tools/extract-skill-descriptions.js                列出所有技能描述
 *   node tools/extract-skill-descriptions.js --prefixes     只输出"界面可见的前缀"
 *   node tools/extract-skill-descriptions.js --out a.json   写入文件
 *
 * 说明：
 *   Antigravity 的技能描述来自磁盘上的 SKILL.md（YAML frontmatter 的 description 字段）。
 *   命令面板/斜杠菜单里显示的就是这些描述（超长部分被 CSS 截断），
 *   词表按"整节点精确匹配 + 长文本前缀匹配"覆盖它们。
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const roots = [
  path.join(os.homedir(), '.gemini'),
  path.join(process.env.APPDATA || '', 'Antigravity')
];

function walk(dir, out) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name === 'SKILL.md') out.push(p);
  }
}

function frontmatter(text) {
  const m = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  return m ? m[1] : null;
}

function readBlock(lines, startIndex) {
  const buf = [];
  for (let i = startIndex; i < lines.length; i++) {
    const ln = lines[i];
    if (/^\S/.test(ln)) break;
    buf.push(ln.trim());
  }
  return buf.join(' ').replace(/\s+/g, ' ').trim();
}

function descriptionOf(text) {
  const fm = frontmatter(text);
  if (!fm) return '';
  const lines = fm.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^description:\s*(.*)$/);
    if (!m) continue;
    const v = m[1].trim();
    if (/^[|>][-+]?$/.test(v) || v === '') return readBlock(lines, i + 1);
    return v.replace(/^["']|["']$/g, '').trim();
  }
  return '';
}

// 取出界面上真正可见的开头部分（第一句，最长 95 字符，按词边界截断）
function visiblePrefix(s) {
  const t = String(s).replace(/\s+/g, ' ').trim();
  if (t.length <= 95) return t;
  const sentence = t.match(/^(.{30,95}?[.!?])\s/);
  if (sentence) return sentence[1];
  let cut = t.slice(0, 95);
  const sp = cut.lastIndexOf(' ');
  if (sp > 60) cut = cut.slice(0, sp);
  return cut;
}

function main() {
  const args = process.argv.slice(2);
  const onlyPrefixes = args.includes('--prefixes');
  const outIdx = args.indexOf('--out');
  const outFile = outIdx >= 0 ? args[outIdx + 1] : null;

  const files = [];
  for (const r of roots) walk(r, files);

  const seen = new Set();
  const items = [];
  for (const f of files) {
    let txt = '';
    try { txt = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const desc = descriptionOf(txt);
    if (!desc) continue;
    const value = onlyPrefixes ? visiblePrefix(desc) : desc;
    if (!value || seen.has(value)) continue;
    seen.add(value);
    items.push({ desc: value, file: f.replace(os.homedir(), '~') });
  }

  const payload = onlyPrefixes ? items.map(i => i.desc) : items;
  const text = JSON.stringify(payload, null, 2);
  if (outFile) {
    fs.writeFileSync(outFile, text, 'utf8');
    console.log(`已写入 ${outFile}（${items.length} 条）`);
  } else {
    console.log(`共 ${items.length} 条`);
    for (const it of items) {
      console.log(typeof it === 'string' ? it : it.desc);
    }
  }
}

main();

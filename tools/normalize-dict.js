const fs = require('fs');
const p = process.argv[2];
const raw = fs.readFileSync(p, 'utf8');
const obj = JSON.parse(raw);
// 统计原始文本里出现过的 key 次数，确认是否有真重复
const seen = new Map();
for (const m of raw.matchAll(/^\s*"((?:[^"\\]|\\.)*)"\s*:/gm)) {
  seen.set(m[1], (seen.get(m[1]) || 0) + 1);
}
const dups = [...seen.entries()].filter(([, c]) => c > 1);
console.log('原始 key 出现次数:', seen.size, '解析后条目:', Object.keys(obj).length);
console.log('重复 key:', dups.length ? dups.map(([k, c]) => `${k} x${c}`).join(', ') : '无');
// 归一化写回（去重、保持插入顺序）
fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
console.log('已归一化写回');

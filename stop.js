'use strict';
// 停止汉化注入进程（依据 launch.js 写下的 pid 文件）
const fs = require('fs');
const path = require('path');

const PID_FILE = path.join(__dirname, 'injector.pid');
let killed = false;

try {
  if (fs.existsSync(PID_FILE)) {
    const pid = Number(String(fs.readFileSync(PID_FILE, 'utf8')).trim());
    if (pid > 0) {
      try {
        process.kill(pid);
        killed = true;
      } catch { /* 进程已不存在 */ }
    }
    fs.unlinkSync(PID_FILE);
  }
} catch { /* 忽略 */ }

console.log(killed ? '已停止汉化注入进程。' : '没有找到正在运行的注入进程。');
console.log('界面刷新后会恢复英文；重新打开「Antigravity-中文版」即可再次汉化。');

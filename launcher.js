#!/usr/bin/env node
'use strict';
/**
 * Antigravity 中文版启动器
 *
 * 流程：清理上一次的注入进程 -> 关闭旧实例 -> 挑空闲端口 -> 启动应用
 *       -> 等待调试端口就绪 -> 拉起注入器
 *
 * 默认全自动、不询问（供桌面快捷方式静默调用）。
 * 加 --ask 参数会在关闭旧实例前询问（供诊断用）。
 */

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const path = require('path');

const APP = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'antigravity', 'Antigravity.exe');
const DIR = __dirname;
const PID_FILE = path.join(DIR, 'injector.pid');
const LAUNCH_LOG = path.join(DIR, 'launcher.log');
const CANDIDATE_PORTS = [9333, 9411, 9527, 10222, 15555, 16333];
const ASK = process.argv.includes('--ask');

const log = (...a) => {
  const line = `[${new Date().toISOString()}] ` + a.join(' ');
  console.log(line);
  try { fs.appendFileSync(LAUNCH_LOG, line + '\n'); } catch { /* 无妨 */ }
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

function portFree(port) {
  return new Promise(resolve => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
}

async function pickPort() {
  for (const p of CANDIDATE_PORTS) {
    if (await portFree(p)) return p;
  }
  return null;
}

function appRunning() {
  const r = spawnSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/NH'], { encoding: 'utf8' });
  return /Antigravity\.exe/i.test(r.stdout || '');
}

function killApp() {
  spawnSync('taskkill', ['/IM', 'Antigravity.exe', '/F'], { stdio: 'ignore' });
}

function killPreviousInjector() {
  try {
    if (!fs.existsSync(PID_FILE)) return;
    const pid = Number(String(fs.readFileSync(PID_FILE, 'utf8')).trim());
    if (pid > 0) {
      try { process.kill(pid); } catch { /* 已经没了 */ }
    }
    fs.unlinkSync(PID_FILE);
  } catch { /* 忽略 */ }
}

async function waitPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return await res.json();
    } catch { /* 还没起来 */ }
    await sleep(800);
  }
  return null;
}

function ask(question) {
  return new Promise(resolve => {
    process.stdout.write(question);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.once('data', buf => {
      process.stdin.pause();
      resolve(buf.toString().trim().toLowerCase());
    });
  });
}

async function main() {
  log('');
  log('========================================');
  log(' Antigravity 中文版');
  log('========================================');

  if (!fs.existsSync(APP)) {
    log('[错误] 找不到 Antigravity.exe');
    log('       预期位置: ' + APP);
    return 1;
  }

  killPreviousInjector();

  if (appRunning()) {
    if (ASK) {
      log('');
      log('检测到 Antigravity 正在运行，需要重启才能开启调试端口。');
      const ans = await ask('继续？[y/N] ');
      if (ans !== 'y' && ans !== 'yes') {
        log('已取消。');
        return 0;
      }
    }
    log('正在关闭已有的 Antigravity ...');
    killApp();
    await sleep(2500);
    if (appRunning()) {
      killApp();
      await sleep(2000);
    }
    if (appRunning()) {
      log('[错误] Antigravity 仍有进程残留，请到托盘右键退出后重试。');
      return 1;
    }
  }

  const port = await pickPort();
  if (!port) {
    log('[错误] 候选端口都被占用，请关掉一些程序后重试。');
    return 1;
  }
  log('调试端口: ' + port);

  log('正在启动 Antigravity ...');
  const child = spawn(APP, ['--remote-debugging-port=' + port], {
    detached: true,
    stdio: 'ignore',
    cwd: path.dirname(APP)
  });
  child.unref();

  log('等待界面就绪 ...');
  const version = await waitPort(port, 90000);
  if (!version) {
    log('[错误] 90 秒内没有检测到端口 ' + port + '。');
    log('       请到托盘彻底退出 Antigravity 后重试。');
    return 1;
  }

  log('端口就绪: ' + (version.Browser || '(未提供)'));

  const injector = spawn(process.execPath, [path.join(DIR, 'injector.js')], {
    stdio: 'inherit',
    env: { ...process.env, AGY_DEBUG_PORT: String(port) }
  });

  try {
    fs.writeFileSync(PID_FILE, String(injector.pid), 'utf8');
  } catch { /* 无妨 */ }

  log('注入器已启动（PID ' + injector.pid + '）');

  return new Promise(resolve => {
    injector.on('exit', code => {
      try { fs.unlinkSync(PID_FILE); } catch { /* 无妨 */ }
      log('注入进程已退出（代码 ' + code + '）。');
      resolve(0);
    });
  });
}

if (require.main === module) {
  main()
    .then(code => process.exit(code || 0))
    .catch(e => {
      console.error('运行失败: ' + e.message);
      process.exit(1);
    });
}

module.exports = { main };

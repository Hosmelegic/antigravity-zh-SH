# Antigravity 中文版

给 [Google Antigravity](https://antigravity.google) 桌面客户端加上简体中文界面。

**不改任何程序文件**，通过 Chrome DevTools 协议在运行时注入翻译层，卸载干净、更新不失效。

![icon](assets/preview.png)

---

## 特性

- **零侵入**：不修改 `app.asar`、不改 `language_server.exe`，Antigravity 自动更新后照常可用
- **随时还原**：直接双击原来的 Antigravity 图标就是英文原版
- **热更新词表**：改 `dict.zh-CN.json` 后正在运行的界面会自动生效，不用重启
- **不破坏内容**：只替换「整个文本节点完全等于词条」的文本，聊天正文、代码、模型名不会被误伤
- **动态文案**：支持正则规则，`57m ago`、`2/4 steps`、`Error ID: xxx`、配额横幅这类会变的文案也能翻

## 覆盖范围

| 区域 | 状态 |
|---|---|
| 侧边栏、对话列表、右键菜单 | ✅ |
| 输入框、模型选择器、权限选择器 | ✅ |
| 设置全部页面（常规/应用/外观/快捷键/通知/模型/浏览器/环境/对话） | ✅ |
| 插件市场（分区标题、按钮、插件简介） | ✅ |
| 命令面板（斜杠命令及其描述） | ✅ |
| 错误卡片、配额横幅、状态提示 | ✅ |
| 顶部原生菜单栏 | ❌ 操作系统绘制，注入层碰不到 |
| Windows 系统通知 | ❌ 原生层发出，同上 |
| 聊天正文 / 模型名 / 技能 ID | ❌ 有意保留原文 |

## 原理

```
┌──────────────┐   spawn    ┌─────────────────┐
│ launcher.js  │──────────▶ │ Antigravity.exe │  --remote-debugging-port=9333
└──────┬───────┘            └────────┬────────┘
       │                             │ 本地 HTTPS 界面
       │ spawn                       ▼
┌──────▼───────┐   CDP(WebSocket)  ┌──────────────┐
│ injector.js  │◀────────────────▶ │ 渲染进程页面 │
└──────┬───────┘                  └──────────────┘
       │ 注入「文本替换 + MutationObserver」
       ▼
  dict.zh-CN.json
```

1. `launcher.js` 挑一个空闲端口，用 `--remote-debugging-port` 启动 Antigravity
2. `injector.js` 连接该端口的 CDP 接口，把翻译脚本注入页面
3. 翻译脚本遍历文本节点，整节点精确匹配词表，命中就替换；`MutationObserver` 负责动态渲染出来的新文案

## 环境要求

- Windows 10 / 11
- [Node.js](https://nodejs.org/) 18+
- 已安装 Google Antigravity（默认安装在 `%LOCALAPPDATA%\Programs\antigravity`）

## 安装

```bat
git clone https://github.com/<your-name>/antigravity-zh.git
cd antigravity-zh
双击 install.bat
```

安装脚本会检查环境、定位 Antigravity，并在桌面创建 **Antigravity-中文版** 快捷方式（带 CN 角标图标）。

不想用安装脚本，也可以直接双击 `start-zh.bat` 手动启动。

## 使用

**双击桌面的「Antigravity-中文版」**

它会自动：结束上一次的注入进程 → 关闭正在运行的 Antigravity → 以调试模式启动 → 注入中文。

> 注意：启动时会强制关闭当前 Antigravity，未保存的对话会中断。

| 场景 | 操作 |
|---|---|
| 想用回英文 | 双击原来的 Antigravity 图标 |
| 界面卡住/异常 | 按 `Ctrl+R` 刷新页面 |
| 汉化没生效 | 双击 `diagnose.bat` 看日志 |
| 想临时停止 | 双击 `stop-zh.bat` |

## 目录结构

```
antigravity-zh/
├─ launcher.js          启动器：挑端口、启应用、等就绪、拉起注入器
├─ injector.js          注入器：CDP 连接 + 下发翻译脚本 + 热更新
├─ stop.js              停止注入进程
├─ dict.zh-CN.json      词表（700+ 条）
├─ test-dict.js         词表离线自测
├─ start-zh.vbs         静默启动（快捷方式指向它）
├─ start-zh.bat         带控制台的启动版本
├─ diagnose.bat         诊断模式（显示日志、关闭前询问）
├─ stop-zh.bat          停止汉化
├─ install.bat          一键安装（创建桌面快捷方式）
├─ assets/
│  ├─ icon.ico          带 CN 角标的多尺寸图标
│  └─ preview.png
├─ scripts/
│  └─ install.ps1
└─ tools/               开发辅助：抓取界面文案、推送词表、生成图标
```

## 参与翻译

词表是纯 JSON，格式 `"英文原文": "中文译文"`：

```json
{
  "New Conversation": "新对话",
  "Waiting for 15m timer, 11m left": "等待 15 分钟计时器，还剩 11 分钟"
}
```

**加词流程**

1. 在界面上找到没翻译的文案
2. 打开 `dict.zh-CN.json` 加一条（键必须和界面文字**完全一致**，含大小写和标点）
3. 保存 —— 如果注入器正在运行，会自动热更新
4. 跑 `node test-dict.js` 确认没有破坏已有规则

**动态文案**在 `injector.js` 的 `RULES` 数组里加正则，例如：

```js
[/^Turn (\d+) of (\d+)$/, m => '第 ' + m[1] + ' 轮，共 ' + m[2] + ' 轮'],
```

**抓取未翻译文案**（需要注入器正在运行）：

```bat
node tools/dump-visible.js 9333   :: 抓当前屏幕可见的英文
node tools/dump-strings.js 9333   :: 抓所有文本节点
node tools/extract-skill-descriptions.js --prefixes   :: 提取技能描述（命令面板里的长文案）
```

## 常见问题

**双击后界面黑屏**
注入脚本破坏了 DOM。先 `Ctrl+R` 恢复，然后运行 `diagnose.bat` 把日志发 issue。本项目的翻译层只改文本节点，不碰元素结构，正常情况下不会出现。

**提示「端口被占用」/ 连到了别的浏览器**
启动器会从 9333 起自动挑空闲端口（9222 常被 Edge 占用，已避开）。

**刷新后变回英文**
页面刷新会重新执行注入脚本。如果刷新后回退成旧译文，说明进程里残留了旧注册，重启一次应用即可。

**会不会有封号风险**
本项目只在本机读取页面文本并替换显示，不修改网络请求、不读取账号数据、不绕过任何服务端校验。但仍属于非官方修改，请自行评估风险。

## 免责声明

本项目为非官方社区项目，与 Google 无关。`assets/icon.ico` 基于 Antigravity 原图标叠加 CN 角标，仅用于标识本工具；Antigravity 及相关商标归 Google 所有。使用本项目造成的任何问题由使用者自行承担，请遵守 [Google Antigravity 服务条款](https://antigravity.google/terms)。

## License

[MIT](LICENSE)

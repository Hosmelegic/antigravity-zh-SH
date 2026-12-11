# Antigravity 中文版 · antigravity-zh-SH

给 [Google Antigravity](https://antigravity.google) 桌面客户端加上简体中文界面。

**不改安装目录里的任何一个字节**——通过 Chromium 官方的调试协议在运行时替换界面文本，关掉即还原，应用更新不受影响。

> **相关链接**
> [Antigravity 官网](https://antigravity.google) ·
> [官方文档](https://antigravity.google/docs) ·
> [下载](https://antigravity.google/download) ·
> [服务条款](https://antigravity.google/terms)

![主界面](assets/screenshot-main.png)

<details>
<summary>更多截图（设置页 / 模型菜单 / 右侧面板）</summary>

![设置](assets/screenshot-settings.png)

![模型菜单](assets/screenshot-model-menu.png)

![右侧面板](assets/screenshot-panel.png)

</details>

---

## 和其它汉化方案的区别

汉化一个 Electron 应用，市面上常见四种做法。它们的成本、风险和可维护性差别很大：

| 方案 | 具体做法 | 主要问题 |
|---|---|---|
| **改 `app.asar`** | 解包 Electron 应用包，替换里面的界面 JS/HTML 字符串，再重新打包 | 改动的是程序本体，官方更新后立即失效；重新打包可能与完整性校验冲突，处理不当会直接起不来；无法一键还原 |
| **二进制补丁** | 定位 `language_server.exe` 里的英文常量，等长替换成中文 | 内嵌字符串按偏移量寻址，长度或位置算错会让整个语言服务崩溃；每次更新都要重做；不可逆 |
| **第三方「一键汉化包」** | 把上面两种做法包成脚本分发 | 本质仍是改程序文件；脚本来源与行为不透明；还原依赖脚本自身实现 |
| **浏览器翻译插件** | 依赖浏览器翻译能力 | Antigravity 界面是内嵌页面，插件注入不到，基本无效 |
| **本项目：运行时注入** | 不碰程序文件，通过调试协议在渲染层替换文本 | 唯一的「代价」是启动时要带一个调试端口开关，见下 |

### 本项目实际做了什么

只有三件事，全部发生在**应用外部**：

1. **带着一个开关启动应用**
   用 `--remote-debugging-port=<空闲端口>` 启动 `Antigravity.exe`。这是 Chromium/Electron 官方提供的调试开关，等价于你在命令行加参数启动。

2. **一个独立的 node 进程连上这个端口**
   通过 Chrome DevTools Protocol 连到本机 `127.0.0.1`，往页面里注入一段脚本。

3. **脚本只改文本节点的显示内容**
   遍历文本节点，命中词表就替换 `nodeValue`；`MutationObserver` 处理后续动态渲染的新文案。

### 本项目不会碰什么

| 项目 | 是否改动 |
|---|---|
| `Antigravity.exe` | ❌ 不改 |
| `resources\app.asar` | ❌ 不打开、不解包、不重打包 |
| `resources\bin\language_server.exe` | ❌ 不打补丁 |
| 注册表 / 系统设置 | ❌ 不动（唯一例外：按你要求创建桌面快捷方式） |
| 网络请求 | ❌ 不拦截、不重放、不修改 |
| 账号凭据 / Token / 对话内容 | ❌ 不读取、不存储、不上传 |
| 应用的界面结构与 DOM 元素 | ❌ 不增删元素，只改已有文本节点的文字 |

翻译全程在本地完成：词表是仓库里的 JSON，注入脚本不发起任何网络请求。

### 自己验证（三条命令）

**1. 程序文件哈希，使用前后应完全一致**

```powershell
Get-FileHash "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe" -Algorithm SHA256
Get-FileHash "$env:LOCALAPPDATA\Programs\antigravity\resources\app.asar" -Algorithm SHA256
Get-FileHash "$env:LOCALAPPDATA\Programs\antigravity\resources\bin\language_server.exe" -Algorithm SHA256
```

**2. 应用启动时只多了一个命令行参数**

```powershell
Get-CimInstance Win32_Process -Filter "name='Antigravity.exe'" | Select-Object CommandLine
```

你应该只看到多了 `--remote-debugging-port=9333` 之类的参数，没有其它改动。

**3. 不用本项目启动，就是原版**

直接双击原来的 Antigravity 图标（不带调试端口），界面完全恢复英文，注入进程也无法连入。

---

## 特性

- **零侵入**：不修改任何程序文件，官方更新后照常可用
- **随时还原**：不去动它，或直接正常启动应用，就是原版
- **词表热更新**：改 `dict.zh-CN.json` 后运行中的界面即时生效，不用重启
- **不破坏内容**：只替换「整个文本节点完全等于词条」的文本，聊天正文、代码块、模型名不会被误伤
- **动态文案**：支持正则规则，`57m ago`、`2/4 steps`、`Error ID: xxx`、配额重置时间这类会变的内容也能翻
- **出错不崩页面**：注入逻辑整体异常隔离，最坏情况只是不翻译

## 覆盖范围

| 区域 | 状态 |
|---|---|
| 侧边栏、对话列表、右键菜单 | ✅ |
| 输入框、模型选择器、权限选择器 | ✅ |
| 设置全部页面（常规 / 应用 / 外观 / 快捷键 / 通知 / 模型 / 浏览器 / 环境 / 对话） | ✅ |
| 插件市场（分区标题、按钮、插件简介） | ✅ |
| 命令面板（斜杠命令及其描述） | ✅ |
| 错误卡片、配额横幅、状态提示 | ✅ |
| 顶部原生菜单栏 | ❌ 由操作系统绘制，注入层接触不到 |
| Windows 系统通知 | ❌ 由原生层发出，同上 |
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
3. 翻译脚本遍历文本节点，整节点精确匹配词表，命中就替换；`MutationObserver` 负责动态渲染的新文案

## 环境要求

- Windows 10 / 11
- [Node.js](https://nodejs.org/) 18+
- 已安装 Google Antigravity（默认在 `%LOCALAPPDATA%\Programs\antigravity`）

## 安装

```bat
git clone https://github.com/Hosmelegic/antigravity-zh-SH.git
cd antigravity-zh-SH
双击 install.bat
```

安装脚本会检查环境、定位 Antigravity，并在桌面创建 **Antigravity-中文版** 快捷方式（带 CN 角标图标）。

不想用安装脚本，也可以直接双击 `start-zh.bat` 手动启动。

## 使用

**双击桌面的「Antigravity-中文版」**

它会自动：结束上一次的注入进程 → 关闭正在运行的 Antigravity → 以调试模式启动 → 注入中文。

> 启动时会强制关闭当前 Antigravity，未保存的对话会中断。

| 场景 | 操作 |
|---|---|
| 想用回英文 | 双击原来的 Antigravity 图标 |
| 界面卡住/异常 | 按 `Ctrl+R` 刷新页面 |
| 汉化没生效 | 双击 `diagnose.bat` 看日志 |
| 想临时停止 | 双击 `stop-zh.bat` |

## 目录结构

```
antigravity-zh-SH/
├─ launcher.js          启动器：挑端口、启应用、等就绪、拉起注入器
├─ injector.js          注入器：CDP 连接 + 下发翻译脚本 + 热更新
├─ stop.js              停止注入进程
├─ dict.zh-CN.json      词表（750 条）
├─ test-dict.js         词表离线自测
├─ start-zh.vbs         静默启动（快捷方式指向它）
├─ start-zh.bat         带控制台的启动版本
├─ diagnose.bat         诊断模式（显示日志、关闭前询问）
├─ stop-zh.bat          停止汉化
├─ install.bat          一键安装（创建桌面快捷方式）
├─ assets/              图标与截图
├─ scripts/install.ps1  安装脚本
└─ tools/               开发辅助：抓取文案、推送词表、生成图标、提取技能描述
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
3. 保存 —— 注入器正在运行时会自动热更新
4. 跑 `node test-dict.js` 确认没有破坏已有规则

**动态文案**在 `injector.js` 的 `RULES` 数组里加正则：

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
注入脚本破坏了 DOM。先 `Ctrl+R` 恢复，再运行 `diagnose.bat` 把日志发 issue。本项目只改文本节点、不碰元素结构，正常情况下不会出现。

**提示端口被占用 / 连到了别的浏览器**
启动器会从 9333 起自动挑空闲端口（9222 常被 Edge 占用，已避开）。

**刷新后变回英文**
页面刷新会重新执行注入脚本；若刷新后回退成旧译文，说明进程里残留了旧注册，重启一次应用即可。

**会不会影响账号安全 / 有封号风险**
本项目不读取凭据、不修改网络请求、不绕过任何服务端校验，只在本机替换显示文本。但它确实以调试模式启动应用，属于非官方用法，请自行评估。

## 作者

| | |
|---|---|
| 作者 | Hosmelegic |
| GitHub | [@Hosmelegic](https://github.com/Hosmelegic) |
| 邮箱 | [275441382@qq.com](mailto:275441382@qq.com) |

欢迎提 Issue 反馈翻译遗漏或功能问题；想一起完善词表的话，直接看 [CONTRIBUTING.md](CONTRIBUTING.md)。
## 免责声明

本项目为非官方社区项目，与 Google 无关。`assets/icon.ico` 基于 Antigravity 原图标叠加 CN 角标，仅用于标识本工具；Antigravity 及相关商标归 Google 所有。使用本项目造成的任何问题由使用者自行承担，请遵守 [Google Antigravity 服务条款](https://antigravity.google/terms)。

## License

[MIT](LICENSE)

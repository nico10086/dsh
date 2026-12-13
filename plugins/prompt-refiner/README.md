# 提示词优化器（Prompt Refiner）

一个 DSH 插件：**按会话开启**。开启后，你发出消息时会先用一次模型调用把它改写成更专业、更具体的中文提示词；**改写结果不会直接执行**，而是先弹出确认框，你可以实时修改，确认后才交给 DSH。

## 安装

插件以本地目录（`link:`）方式装进 DSH profile：

1. 克隆本仓库（多插件合集），插件目录就是 `DSH/plugins/prompt-refiner`，例如放在 `~/.dsh/assets/repos/DSH/plugins/prompt-refiner`；
2. 在 profile 的 `package.json` 里加依赖和 bundle：

   ```json
   {
     "dependencies": {
       "@local/dsh-prompt-refiner": "link:C:/Users/<you>/.dsh/assets/repos/DSH/plugins/prompt-refiner"
     },
     "dsh": {
       "profile": {
         "bundles": ["@local/dsh-prompt-refiner"]
       }
     }
   }
   ```

3. 运行一次 `dsh plugin --profile <profile> install`（让 `link:` 生效），然后重启 DSH，或在 **插件管理器** 里启用「提示词优化器」。

依赖 `@deepseek-ai/schemastery` 由 DSH 宿主提供，仓库本身不需要 `node_modules`；只有跑单元测试时要先 `npm install`。

## 开关与确认流程

1. 输入框底部工具行、模型选择器左边的 ✨ 按钮，点开是设置对话框：
   - **本会话开关**：只影响当前会话，其他会话互不影响；
   - **改写风格**：精简（默认）/ 标准 / 详细；
   - 底部显示当前优化模型。
2. 开启后发一条消息：DSH 会先改写，然后弹出一个**确认对话框**（含可编辑文本框）：
   - 「确认发送」：把（可能修改过的）提示词交给 DSH；
   - 「用原文发送」：放弃改写，使用你原本的消息；
   - 「取消发送」：本次不发送（DSH 不会执行）。
   - 也可以按 `Ctrl+Enter` 直接确认发送。
3. 没有客户端连接、设置服务不可用或确认超时（默认 5 分钟）时，插件会自动回退到你的原始消息，保证回合不会卡死。

## 三种风格

| 风格 | 大致篇幅 | 结构 |
|---|---|---|
| 精简（默认） | 80–250 字 | 一段话或 3–5 条要点，不写长章节 |
| 标准 | 150–400 字 | 目标 / 具体要求 / 交付与验收 |
| 详细 | ≤1500 字 | 角色、背景、要求、验收、假设、待确认 |

风格是全局设置；切换后下一条消息生效。

## 它怎么工作

- 监听 `agent/pre-step`，只在**根会话**（你自己的对话）里替换消息；子代理、Agent 团队、定时任务等系统消息不会被动。
- 改写时附带**最近几轮对话 + 当前工作目录 + 工作目录顶层条目**。
- 改写规则：不改变原意和明确要求，不新增硬性需求，不编造事实；输出中文，技术名词/文件名/命令保持原文；纯寒暄原样返回。
- 确认握手复用插件配置的 `uiPending` / `uiDecision` 字段（volatile，即时生效）：Host 发布待确认内容，客户端写入用户决定；轮询间隔 150ms。
- 任何失败（超时、模型报错、空输出、疑似被翻译成英文）都会回退，不影响正常回答。
- 每条消息多一次模型调用，回答前通常多 1~3 秒；确认框会额外占用你的操作时间。

## 配置（Settings → Plugins → 提示词优化器，或 profile patch）

| 字段 | 默认 | 说明 |
|---|---|---|
| `style` | `concise` | 改写风格：`concise` / `standard` / `detailed` |
| `sessionStates` | `{}` | JSON map：sessionId → 是否在本会话开启 |
| `confirmBeforeSend` | `true` | 改写后是否等待用户确认 |
| `confirmTimeoutMs` | `300000` | 确认超时；超时回退原消息 |
| `provider` / `model` | `deepseek-official` / `deepseek-flash` | 优化使用的模型路由 |
| `timeoutMs` | `20000` | 单次改写超时 |
| `maxOutputTokens` | `1400` | 改写输出上限（风格会再收紧） |
| `contextMessages` | `8` | 带给优化器的最近消息条数，0 表示不带上下文 |
| `includeProjectInfo` | `true` | 是否附带工作目录和顶层条目 |
| `skipTrivialMessages` | `true` | 是否跳过“谢谢/继续/好的”这类无任务消息 |
| `uiPending` / `uiDecision` | 空 | 内部握手字段，请勿手动编辑 |

## 本地开发与验证

```powershell
node tests/host.test.mjs
node tests/client.test.mjs
```

- `tests/host.test.mjs`：按会话开关、三种风格、确认握手（确认/编辑/原文/取消/无客户端/超时）、失败回退、来源过滤、子会话过滤、volatile schema。
- `tests/client.test.mjs`：模块与三个 slot 注册、按钮/设置对话框/确认对话框渲染、按会话开关写入、风格切换、确认/原文/取消三种决定写入、中英字典。

## 兼容性

- Host 通过 Agent 注册表枚举在线会话：优先 `ctx.agents.list()`（DSH 0.2.2+），回退旧版 `ctx.agents.roots()`。两者都不可用时插件照常加载，只是先不接管已存在的会话——之后新建的根会话仍会通过 `agent/created` 挂上，不会因为 API 改名导致整个插件加载失败。
- 已验证的 DSH 版本：`0.2.2-rc.5`、`0.3.0-rc.1`（2026-12）。0.3.0 没有改动本插件依赖的面：`agent/pre-step` waterfall 与 `{ kind: 'enter', messages }` 决策、`session.deriveMessages()`、`fs.listDir()`、`ctx.llm.stream()`、`typertGateway.hasLiveClient()`、`settings.update()`、客户端 slot `conversation.input.right` / `shell.overlay` 均保持原样。

## 排错：DSH 更新 / 重装后插件「消失」

症状：输入框旁没有 ✨ 按钮，插件管理器里「提示词优化器」缺行或显示缺失，启动日志出现
`dsh: cannot resolve profile bundle "@local/dsh-prompt-refiner"`。

原因：`link:` 依赖指向的目录搬了家（换仓库位置、`plugin-src` → `repos/DSH/plugins` 之类），而 profile 里有三处仍缓存着旧路径，DSH 解析失败就跳过整个 bundle：

1. `~/.dsh/profiles/<profile>/package.json` 的 `dependencies`；
2. `~/.dsh/profiles/<profile>/node_modules/@local/dsh-prompt-refiner`（junction / 符号链接）；
3. `~/.dsh/profiles/<profile>/pnpm-lock.yaml` —— 最容易漏：下次 `dsh plugin install` 或 DSH 更新时 pnpm 会按它重建链接，把旧路径又写回来。

修复（Windows，profile 名以 `desktop` 为例）：

```powershell
$prof   = "$HOME\.dsh\profiles\desktop"
$link   = "$prof\node_modules\@local\dsh-prompt-refiner"
$target = "$HOME\.dsh\assets\repos\DSH\plugins\prompt-refiner"

# 1) 让 package.json 与 pnpm-lock.yaml 的 link: 路径都等于 $target
# 2) 重建链接：junction 必须用 rmdir 删，不要用 Remove-Item -Recurse
cmd /c rmdir "$link"
cmd /c mklink /J "$link" "$target"
```

更省事的做法是把 `package.json` 改对后直接跑 `dsh plugin --profile desktop install`，由 pnpm 一并重写 lockfile 和链接。

改完无需重启：在插件管理器里把「提示词优化器」关一次再开即可；之后仍按会话用 ✨ 开关。

## 卸载

插件管理器 → 提示词优化器 → 移除。插件以 `link:` 方式指向本目录，移动/删除本目录会让插件失效。

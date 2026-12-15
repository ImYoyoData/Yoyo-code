# 上游 ZCode 4.2.0 修复移植说明

本文记录从上游 `zai-org/ZCode` 4.2.0 同步到本仓库的第二轮修复。上一轮（新标签页启动器、附件预览侧栏）见
[upstream-v4.2-port.md](./upstream-v4.2-port.md)。

> 如果要把同一批修改交给另一个项目，直接发 [handoff-other-project-v4.2.md](./handoff-other-project-v4.2.md)；
> 那份文档是独立的执行清单，包含每项的上游路径、目标路径、关键改动和验收命令。

> 目标：只移植本地优先、无账号、无官方云服务、无语音的修复与本地功能；
> 所有依赖官方 OAuth、Coding Plan、云端订阅、官方 MCP、远程 server、手机 relay、Bots、data-sync、
> 遥测看板和语音的改动均不移植。

| 项目        | 值                                                                                                                                  |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 上游仓库    | <https://github.com/zai-org/ZCode>                                                                                                  |
| 参考 commit | [`82a618d4`](https://github.com/zai-org/ZCode/commit/82a618d43999f50b22115cfba5d602ec2c6b9e8b)（`chore: sync ZCode source v4.2.0`） |
| 对照基线    | 上游 [`a4b4445`](https://github.com/zai-org/ZCode/commit/a4b4445141eb7d3b3e99eada9292775383bfc44e)（v4.0.0）                        |
| 分叉点      | `872ad960`（上游 v3.14.0）；两边只能按功能域移植，不能直接 merge                                                                    |
| 本地仓库    | <https://github.com/ImYoyoData/Yoyo-code>                                                                                           |

## 一、本轮做了什么

### 1. Windows 文件锁 delete-pending 修复

**问题**：Windows 上锁目录被上一持有者 `rmdir` 后，若仍有句柄打开（等待方 stat、杀软、索引），
目录处于 delete-pending，此时 `mkdir(<file>.lock)` 返回 `EPERM`/`EACCES` 而不是 `EEXIST`。
旧实现把它当致命错误，Host 换取模型鉴权失败，整轮以 `retryable=false` 结束。

**修复**：仅 Windows 且仍在建锁 mkdir 阶段时把 `EPERM`/`EACCES` 当锁占用，走同一等待循环并受
`maxWaitMs` 约束；耗尽后抛原始错误。POSIX 保持立即抛出。

| 类别     | 文件                                                                           |
| -------- | ------------------------------------------------------------------------------ |
| 本地实现 | `packages/shared/src/node/atomicFileLock.ts`                                   |
| 上游实现 | `packages/shared/src/node/atomicFileLock.ts`                                   |
| 上游测试 | `apps/zcode-cli/packages/adapters/tests/file-lock-windows-mkdir-eperm.test.ts` |
| 本地测试 | 未新增（上游测试依赖 vitest 模块 mock，本次未改写）                            |

### 2. 自动 git 快照加固

**问题**：自动 `git status` 不经过权限判定，会执行工作区里的 `git.exe`、仓库配置的
`fsmonitor`/hooks/filter driver，并继承 `GIT_DIR` 读到另一个仓库。

**修复**：

- 从 PATH 解析 git 绝对路径，不再按裸名启动；
- 丢掉继承的 `GIT_DIR`/`GIT_WORK_TREE` 等仓库与配置选择变量；
- 用固定的 `-c`/`GIT_CONFIG_COUNT` 关掉 `core.fsmonitor`、`core.hooksPath`、filter driver；
- status 前先纯读取列出所有 filter driver，探测失败或解析异常时 fail-closed；
- 是否 git 仓库改为从真实路径向上查找 `.git`，不再依赖 `git rev-parse`；
- 分支名改用 `symbolic-ref`，无提交时也能拿到分支；
- 命令并行执行，卡住的仓库不再串行等 7–9 次 3 秒超时。

| 类别     | 文件                                                                                           |
| -------- | ---------------------------------------------------------------------------------------------- |
| 本地实现 | `apps/zcode-cli/packages/adapters/src/context/git-snapshot.ts`                                 |
| 本地辅助 | `apps/zcode-cli/packages/adapters/src/exec/windows-executable.ts`（新增 `splitWindowsPath`）   |
| 本地类型 | `apps/zcode-cli/packages/contracts/src/interfaces/context-source.port.ts`（新增 `GitContext`） |
| 本地测试 | `apps/zcode-cli/packages/adapters/test/git-snapshot-hardening.test.ts`（4 项）                 |
| 上游测试 | `apps/zcode-cli/packages/adapters/tests/git-snapshot-hardening.test.ts`                        |

### 3. 日志脱敏保留 token 计数

**问题**：日志按敏感键名包含 `token` 就删除，`inputTokens`、`maxOutputTokens`、`cacheReadTokens`
这类用量/预算计数也被写盘前删掉，无法证明压缩为何连续触发。

**修复**：新增与上游手动导出、反馈上传共用的计数键白名单 `isTokenCountKeyName`；
布尔、`null`、`undefined` 不写 `[Redacted]`；真正凭据键仍删除。

| 类别       | 文件                                                        |
| ---------- | ----------------------------------------------------------- |
| 本地实现   | `apps/zcode-cli/packages/adapters/src/logging/serialize.ts` |
| 本地白名单 | `packages/shared/src/token-count-keys.ts`（新增）           |
| 本地导出   | `packages/shared/src/index.ts`                              |
| 上游白名单 | `packages/shared/src/feedback-privacy/tokenCountKey.ts`     |
| 上游测试   | `apps/zcode-cli/packages/adapters/tests/logging.test.ts`    |

### 4. 本地 provider 配置错误分类

**问题**：API Key 为空或格式不对时，错误发生在请求发出前，没有 HTTP 状态，旧分类落到
`model_request_failed / unknown`，界面和监控都看不出是没配好 Key；同时这类错误可能被当成供应商
业务码重建，丢掉 runtime 归因。

**修复**：

- 新增 `isLocalProviderConfigurationError` / `findLocalProviderConfigurationError`，只认
  `provider_not_configured + runtime 归因`；
- `provider-finish-business-error` 遇到本地配置错误不再重建供应商业务错误；
- `failure-classifier` 在 abort 之后、idle timeout 之前返回稳定的 `ProviderNotConfigured`。

| 类别     | 文件                                                                           |
| -------- | ------------------------------------------------------------------------------ |
| 本地实现 | `apps/zcode-cli/packages/adapters/src/model/errors.ts`                         |
| 本地实现 | `apps/zcode-cli/packages/adapters/src/model/failure-classifier.ts`             |
| 本地实现 | `apps/zcode-cli/packages/adapters/src/model/provider-finish-business-error.ts` |
| 上游测试 | `apps/zcode-cli/packages/adapters/tests/failure-classifier.test.ts`            |

### 5. OpenCode Go Gemini 入口识别

**问题**：OpenCode Go 的 Gemini 路径不带会话头会返回 400 `MissingSessionID`；旧实现只认
`/zen/go/v1`，`/inference/go/` 前缀不带 `x-opencode-session`。

**修复**：只认 `opencode.ai` 的 `/inference/go/` 前缀为 Go 入口，Zen 的 `/inference/<provider>/`
不发送会话头。

| 类别     | 文件                                                             |
| -------- | ---------------------------------------------------------------- |
| 本地实现 | `apps/zcode-cli/packages/adapters/src/model/opencode-session.ts` |
| 上游实现 | 同路径                                                           |

### 6. memory 文件写入权限收紧（安全修复）

**问题**：前台 `Write`/`Edit` 写入 memory 目录内的 `.md` 曾按路径自动放行，覆盖了默认 `build`
的审批确认与 `plan` 的只读拒绝，未受信任输入可零弹窗改写 `MEMORY.md` 并在新会话注入指令。

**修复**：

- 删除 `applyMemoryFilePermission` 自动放行；
- 前台 memory 写入统一走 `PermissionService`；
- 保留 `PermissionRequest` hook 把普通写入改写到 memory 目录后的重新判定，防止绕过确认；
- 后台 Extraction/Dream 仍由独立 `yolo` 执行器和 `evaluateMemoryAgentToolPolicy` 约束。

| 类别 | 文件                                                                         |
| ---- | ---------------------------------------------------------------------------- |
| 删除 | `apps/zcode-cli/packages/core/src/tool/executor/memory-file-permission.ts`   |
| 修改 | `apps/zcode-cli/packages/core/src/tool/executor/permission-flow.ts`          |
| 修改 | `apps/zcode-cli/packages/core/src/tool/executor/permission-input-recheck.ts` |

### 7. `uniq` 输出参数不再被当成只读

**问题**：`uniq [INPUT [OUTPUT]]` 的第二个位置参数会创建或覆盖输出文件，旧策略配置为
`allowAnyArgs: true`，导致 `uniq src dst` 在 Build 下免审批写盘、在 Plan 下放行。

**修复**：

- 改成 `safeFlags + 位置参数回调`；
- 选项白名单与非负整数参数校验；出现首个位置参数后不允许任何后续参数；
- `--` 之后最多一个参数；
- 未引用通配符按保守口径拒绝（本地解析器没有保留引号信息）；
- `hasKnownBashWriteOption` 同步识别，展示层不再把它归为纯读。

| 类别     | 文件                                                                                     |
| -------- | ---------------------------------------------------------------------------------------- |
| 本地实现 | `apps/zcode-cli/packages/core/src/tool/handlers/bash-readonly-policy-argv.ts`            |
| 本地实现 | `apps/zcode-cli/packages/core/src/tool/handlers/bash-readonly-policy-callbacks.ts`       |
| 本地实现 | `apps/zcode-cli/packages/core/src/tool/handlers/bash-readonly-policy-flags-text.ts`      |
| 本地实现 | `apps/zcode-cli/packages/core/src/tool/handlers/bash-readonly-policy-simple-commands.ts` |
| 本地测试 | `apps/zcode-cli/packages/core/test/model-anomaly-repeated-result.test.ts`（uniq 4 项）   |
| 上游文档 | `apps/zcode-cli/docs/bash-tool-ast-permission-semantics.md`                              |

### 8. 技能扫描容错与超长描述

**问题 A**：用户技能根下有一个读不出来的条目，整个根返回空，同根其他技能全部不可用。
**修复 A**：非插件根传入 `onEntryError`，单个条目失败只影响自己并逐条发 `skill_scan_failed` 诊断；
`ENOTDIR` 视为常态缺失；插件根保持整根失败。

**问题 B**：第三方 skill 的 frontmatter description 超过 1024 字符时整个 skill 被丢弃。
**修复 B**：截断到上限并继续加载，诊断降级为 warning；截断避免切断 UTF-16 代理对。

| 类别     | 文件                                                                       |
| -------- | -------------------------------------------------------------------------- |
| 本地实现 | `apps/zcode-cli/packages/adapters/src/skills/index.ts`                     |
| 本地实现 | `apps/zcode-cli/packages/adapters/src/skills/scan.ts`                      |
| 上游测试 | `apps/zcode-cli/packages/adapters/tests/skills-entry-errors.test.ts`       |
| 上游测试 | `apps/zcode-cli/packages/adapters/tests/skill-catalog-diagnostics.test.ts` |

### 9. 相同调用拿到相同结果时提醒模型

**问题**：模型在同一轮里反复用相同输入调用同一工具并拿到相同结果，浪费上下文和时间。
**修复**：在最近 10 个已结算工具批次内统计 `toolName + input + result digest`；累计达到阈值
（默认 2）时注入一次提醒并记 `ModelAnomalyWarning`；同一个键只提醒一次；轮询/任务类工具豁免。

| 类别         | 文件                                                                              |
| ------------ | --------------------------------------------------------------------------------- |
| 本地实现     | `apps/zcode-cli/packages/core/src/runtime/helpers/model-anomaly.ts`               |
| 本地实现     | `apps/zcode-cli/packages/core/src/runtime/methods/turn-tool-warnings.ts`          |
| 本地状态     | `apps/zcode-cli/packages/core/src/runtime/methods/turn-loop-state.ts`             |
| 本地状态重置 | `apps/zcode-cli/packages/core/src/runtime/methods/turn-loop.ts`                   |
| 本地接线     | `apps/zcode-cli/packages/core/src/runtime/methods/turn-tools.ts`                  |
| 本地契约     | `apps/zcode-cli/packages/contracts/src/config/index.ts`                           |
| 本地事件     | `apps/zcode-cli/packages/contracts/src/events/session.events.ts`                  |
| 本地测试     | `apps/zcode-cli/packages/core/test/model-anomaly-repeated-result.test.ts`（2 项） |
| 上游测试     | `apps/zcode-cli/packages/core/tests/runtime-tool-loop.test.ts`                    |

### 10. PDF 附件页数上限

**问题**：PDF 附件入口只按 20MiB 和 `%PDF` magic 判断，超过 Read 整读上限（10 页）的 PDF
也整份进入请求；同一个文件由 Read 工具整读时会被拒绝，两处规则不一致。

**修复**：

- 解析附件时用 `PdfDocumentPort.getPageCount`（`pdfinfo`）取页数，写入 `source.pageCount`；
- 本地路径和 artifact URI 两种形态都取；取不到时按未知继续，整份发送；
- 请求投影时，模型能按页读（`supportsPdf && supportsImage !== false`）且引用路径以 `.pdf`
  结尾的 PDF，超过 10 页就换成固定的引用文字，不再发送 PDF 数据；
- 引用文字包含路径、页数和文件大小，要求模型用 `Read` 的 `pages` 参数分页读取；
- 超限 PDF 不再追加路径行；compact、目标完成验证和记忆代理不做路径投影，保持已知限制；
- 日志新增 `turn.attachment.pdf_page_limit_exceeded`（info）与
  `turn.attachment.pdf_page_count_unavailable`（warn）。

| 类别     | 文件                                                                            |
| -------- | ------------------------------------------------------------------------------- |
| 本地实现 | `apps/zcode-cli/packages/contracts/src/model/index.ts`（`pageCount`）           |
| 本地实现 | `apps/zcode-cli/packages/contracts/src/model/media-policy.ts`                   |
| 本地实现 | `apps/zcode-cli/packages/contracts/src/tools/read-pdf.ts`                       |
| 本地实现 | `apps/zcode-cli/packages/core/src/runtime/helpers/attachment-pdf.ts`            |
| 本地实现 | `apps/zcode-cli/packages/core/src/runtime/helpers/attachment-media-resolver.ts` |
| 本地实现 | `apps/zcode-cli/packages/core/src/runtime/helpers/attachments.ts`               |
| 本地实现 | `apps/zcode-cli/packages/core/src/runtime/helpers/media-capability.ts`          |
| 本地实现 | `apps/zcode-cli/packages/core/src/runtime/helpers/media-attachment-path.ts`     |
| 本地实现 | `apps/zcode-cli/packages/core/src/runtime/deps.ts`                              |
| 本地实现 | `apps/zcode-cli/packages/core/src/runtime/methods/model.ts`                     |
| 本地接线 | `apps/zcode-cli/packages/core/src/runtime/methods/turn.ts`                      |
| 本地接线 | `apps/zcode-cli/packages/core/src/runtime/methods/steering.ts`                  |
| 本地测试 | `apps/zcode-cli/packages/core/test/pdf-attachment-page-limit.test.ts`（5 项）   |
| 上游文档 | `apps/zcode-cli/docs/design/v2/message-attachments.md`「PDF 附件的页数上限」    |

### 11. 动态 workflow `world.run` 运行期授权

**问题**：`world.run` 的授权以前只在编译期（命令必须是字面量、确认窗展示命令集），运行期不复验。
脚本是任意 TypeScript，cell 不是安全边界：代码可以绕过 lowering 直接拿宿主桥发 `run`，
编译器没见过的命令照样执行。

**修复**：

- 编译产物把 `collectWorldRunCommands().commands` 随 `EngineConfig.worldRunCommands` 带进引擎；
- 引擎在铸 ordinal、落 journal、进 driver 之前核验命令在集合里；
- 不在集合里则整个 run 以新错误码 `UndeclaredWorldRun` 失败，不执行、不落行、不发节点事件；
- 缺席命令集按空集 fail-closed；
- 错误信息里的站点和命令截断到 120 字符，避免超长 cell 字符串进 journal。

| 类别     | 文件                                                                                     |
| -------- | ---------------------------------------------------------------------------------------- |
| 本地实现 | `apps/zcode-cli/packages/dynamic-workflow/src/engine/engine.ts`                          |
| 本地实现 | `apps/zcode-cli/packages/dynamic-workflow/src/engine/engine-state.ts`                    |
| 本地实现 | `apps/zcode-cli/packages/dynamic-workflow/src/engine/engine-world.ts`                    |
| 本地实现 | `apps/zcode-cli/packages/dynamic-workflow/src/engine/types.ts`                           |
| 本地实现 | `apps/zcode-cli/packages/dynamic-workflow-runtime/src/harness.ts`                        |
| 本地接线 | `apps/zcode-cli/packages/bootstrap/src/app/dynamic-workflow-run-launch.ts`               |
| 本地接线 | `apps/zcode-cli/packages/bootstrap/src/app/dynamic-workflow-snippet-service.ts`          |
| 本地测试 | `apps/zcode-cli/packages/dynamic-workflow/test/world-run-authorization.test.ts`（4 项）  |
| 上游测试 | `apps/zcode-cli/packages/dynamic-workflow/tests/engine/world-run-authorization.test.ts`  |
| 上游测试 | `apps/zcode-cli/packages/dynamic-workflow-runtime/tests/world-run-authorization.test.ts` |

### 12. 主题跟随系统变化

**问题**：`theme === "system"` 时 store 里的值不随系统外观变化，被 memo 的组件（如消息 markdown）
props 不变就不会重渲染，已显示内容停在旧配色。

**修复**：新增 `useResolvedTheme`，用 `useSyncExternalStore` 订阅根节点 `dark` class 的
`MutationObserver`；`applyTheme` 写完 class 后再通知组件，避免 store 与 hook 各自监听
`matchMedia` 造成顺序不定。

| 类别     | 文件                          |
| -------- | ----------------------------- |
| 本地实现 | `packages/ui/src/useTheme.ts` |
| 上游实现 | 同路径                        |

### 13. 打开方式菜单缓存与防误点

**问题**：每次打开「打开方式」菜单都先清空成「加载中」，异步结果回来后菜单项整体下移，
用户瞄准的项被挤走；异步内容回来后点击会点到别的项。

**修复**：

- 关联应用按「工作区 + 完整路径」缓存 10 分钟，候选数量按「工作区 + 扩展名」记录；
- 同一文件再次打开先用缓存出完整列表，后台刷新；
- 查询中按同类型文件上次的候选数预留占位行；
- 新增 `useMenuLayoutShiftGuard`：菜单内容高度或项顺序变化后 400ms 内吞掉指针点击，
  菜单保持打开；键盘 Enter 不拦；搜索框输入造成的高度变化不算。

| 类别     | 文件                                                                                                             |
| -------- | ---------------------------------------------------------------------------------------------------------------- |
| 本地新增 | `packages/ui/src/file-menu/fileApplicationCache.ts`                                                              |
| 本地修改 | `packages/ui/src/file-menu/useFileApplications.ts`                                                               |
| 本地修改 | `packages/ui/src/file-menu/FileApplicationChoices.tsx`                                                           |
| 本地修改 | `packages/ui/src/file-menu/FileApplicationSubmenu.tsx`                                                           |
| 本地新增 | `packages/ui/src/components/ui/menuLayoutShiftGuard.ts`                                                          |
| 本地修改 | `packages/ui/src/components/ui/dropdown-menu.tsx`                                                                |
| 本地修改 | `packages/ui/src/components/ui/context-menu.tsx`                                                                 |
| 本地修改 | `packages/ui/src/lib/openWithEditors.ts`（`getEditorDisplayName`）                                               |
| 本地词条 | `packages/ui/src/i18n/locales/zh-CN.ts` / `en-US.ts`（`appHeader.editorName.explorer`）                          |
| 上游测试 | `packages/ui/test/browser/manual-review/pending/worktrees-settings.test.mjs`（菜单防误点场景在同批浏览器用例中） |

## 二、明确没有移植的 4.2.0 改动

这些改动要么依赖官方云服务/账号/语音，要么依赖本地尚不存在的 4.0 子系统。列出上游路径，方便另一个项目按需继续。

### 1. 账号、官方云服务与订阅（全部跳过）

| 上游路径                                                                                                     | 原因                                     |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| `apps/zcode-cli/packages/adapters/src/auth/coding-plan-api-key.ts`                                           | Z.AI Coding Plan / 业务 token / PAT 换证 |
| `apps/zcode-cli/packages/adapters/src/auth/zai-business-token-cache.ts`                                      | 同上（4.2.0 删除该文件）                 |
| `apps/zcode-cli/packages/bootstrap/src/auth-login.ts`                                                        | OAuth 登录流程                           |
| `packages/services/src/model-provider/accountProvider*`                                                      | 账号 Provider、团队版、Coding Plan       |
| `packages/services/src/usage-stats/*`                                                                        | 订阅用量与配额                           |
| `packages/ui/src/v4/ConversationQuotaBanner.tsx`、`useV4SessionQuotaBanner.ts`、`sessionQuotaBannerState.ts` | 云端配额横幅                             |
| `packages/ui/src/hooks/useUsageEntitlement.ts`                                                               | 订阅权益                                 |
| `packages/ui/src/settings/model-provider-section/StatusCards.tsx`、`CodingPlanEmbeddedWebviewDialog.tsx`     | 官方套餐/订阅卡片                        |
| `packages/desktop/src/main/desktopOAuthDeepLink.ts`                                                          | OAuth 深链                               |
| `packages/shared/src/project-access-token*.ts`                                                               | Project Access Token 换证                |

### 2. 远程 server、手机远控与官方 relay（全部跳过）

| 上游路径                                                                                                   | 原因                                                                |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `packages/services/src/remote-projects/*`                                                                  | 远程项目与 server 更新                                              |
| `packages/services/src/source-server/*`、`packages/shared/src/source-server/*`                             | 源码 server 连接                                                    |
| `packages/shared/src/web-remote-relay/*`                                                                   | 手机远控 relay v2                                                   |
| `packages/shared/src/server-remote.ts`、`remote-sync.ts`                                                   | 远端协议与同步                                                      |
| `packages/services/src/app-control/*`                                                                      | 依赖 server 远端的应用控制                                          |
| `packages/bootstrap/src/zcode-protocol-v4/materialization/*`                                               | 远端物化                                                            |
| `packages/desktop/src/main/browserView/chromeExtension/*`、`packages/desktop/resources/chrome-extension/*` | Chrome 扩展桥（本地功能，但依赖新的扩展后端与权限面，未在本轮立项） |

### 3. Bots、data-sync、遥测与反馈上传（全部跳过）

| 上游路径                                                                              | 原因                                       |
| ------------------------------------------------------------------------------------- | ------------------------------------------ |
| `packages/services/src/bots/*`、`packages/ui/src/BotsDialog.tsx`                      | 飞书 Bots                                  |
| `packages/services/src/data-sync/*`、`packages/ui/src/data-sync/*`                    | 设备数据同步                               |
| `packages/shared/src/conversation-telemetry/*`、`packages/ui/src/lib/appTelemetry.ts` | 会话遥测看板                               |
| `packages/shared/src/feedback-privacy/*`（除 `tokenCountKey.ts`）                     | 反馈上传隐私脱敏管线；本轮只取计数键白名单 |
| `packages/services/src/feedback/feedbackLogArchive.ts`                                | 反馈日志上传                               |

### 4. 托管 worktree 库存与 Review 分支比较（依赖缺失后端）

| 上游路径                                                                                                                         | 原因                                                |
| -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `packages/services/src/managed-worktree-tasks/*`                                                                                 | 托管 worktree 库存；依赖 project-storage / 任务索引 |
| `packages/services/src/git/managed-worktree/*`                                                                                   | 同上                                                |
| `packages/ui/src/managed-worktrees/*`、`packages/ui/src/project-sidebar/task-reveal.ts`                                          | 库存面板与任务 reveal；依赖上面的服务               |
| `packages/services/src/project-storage/*`                                                                                        | scope 分库迁移、启动完整性、任务索引文件恢复        |
| `packages/ui/src/GitPane/*`、`packages/ui/src/GitPane.tsx`、`packages/ui/src/GitActionMenu.tsx`                                  | Git 仓库级 Review / 分支比较 / 截断提示             |
| `packages/services/src/git/gitService.ts`、`providers/gitCommandProvider.ts`、`repo/gitCliRepo.ts`、`packages/shared/src/git.ts` | 上面 UI 的服务端变更                                |

> 说明：`project-sidebar/task-reveal.ts` 单独看是任务定位功能，但它与 worktree 分组、任务分组视图
> 是同一批改动；本地 `ProjectSidebar` 结构较旧，硬搬会引入第二套任务分组状态，因此整块留待后续。

### 5. 新增语言包与内置供应商配置（未移植）

| 上游路径                                                          | 原因                                                                                           |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `packages/ui/src/i18n/locales/{es-ES,hi-IN,id-ID,pt-BR,tr-TR}.ts` | 5 个新语言包；本轮没有对应翻译资源                                                             |
| `config/provider/zcode-builtin.json` / `zcode-builtin.test.json`  | GLM-5.4、MiniMax M4、Gemini 4、TokenHub 聚合器预设；与无账号 fork 的 Provider 策略需要单独对齐 |
| `packages/ui/src/assets/provider-icons/model-provider-google.png` | 同上                                                                                           |

### 6. Google Gemini 协议支持（未移植）

| 上游路径                                                                        | 原因                                                                               |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `apps/zcode-cli/packages/adapters/src/model/model-execution.ts`                 | 新增 `google` provider kind、`@ai-sdk/google`、Gemini Interactions/GenerateContent |
| `apps/zcode-cli/packages/adapters/src/model/runner-normalization.ts`            | `providerReplay` 签名回放                                                          |
| `apps/zcode-cli/packages/adapters/src/model/reasoning-history-normalization.ts` | Google 签名跨模型清理                                                              |
| `apps/zcode-cli/packages/contracts/src/model/index.ts`                          | `providerReplay` 字段与流事件字段                                                  |
| `apps/zcode-cli/docs/design/v2/model/google-gemini-protocols.md`                | 协议规格                                                                           |
| `apps/zcode-cli/packages/adapters/tests/google-*.test.ts`                       | 真实 wire / 回放测试                                                               |

> 本轮只保留了时间线修复与 PDF/子代理等通用逻辑，没有引入 `providerReplay`；如果另一个项目要接
> Gemini，按上面文件顺序移植，并把 `@ai-sdk/google` 加到 adapters 依赖。

### 7. 子代理 parked / child-run-end（未移植）

| 上游路径                                                          | 原因                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------------------ |
| `apps/zcode-cli/packages/core/src/subagent/runner.ts`             | 子代理 parked 状态、启动/停止收尾、恢复对账（约 700 行变更） |
| `apps/zcode-cli/packages/core/src/subagent/child-run-end.ts`      | 新增子运行关闭契约                                           |
| `apps/zcode-cli/packages/core/src/runtime/methods/background*.ts` | 后台任务 parked / resumed 投影                               |
| `apps/zcode-cli/packages/contracts/src/events/*`                  | `parked` 字段与事件                                          |
| `apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/*`       | 冷恢复、子代理目录查询                                       |

> 本地已有较完整的子代理恢复逻辑，但缺少 `parked` 状态与 4.2.0 的收尾认领/对账模型；这是独立子系统，
> 需要单独一轮规格与测试，不能只搬一个字段。

### 8. 会话数据库 owner_project_path 迁移（未移植）

| 上游路径                                                                                  | 原因                                   |
| ----------------------------------------------------------------------------------------- | -------------------------------------- |
| `apps/zcode-cli/packages/adapters/src/storage/session-store/migrations.ts`                | 新增 `0027_session_owner_project_path` |
| `.../rows.ts`、`.../codecs.ts`、`.../repositories/sessions.ts`、`.../schema.baseline.sql` | 会话删除、purge、owner path            |
| `packages/services/src/session/taskIndexRepo.ts`                                          | 任务索引与 project-storage 迁移        |

> 修改数据库结构需要与模块维护者确认 migration、兼容和回滚策略；本轮没有单方面加 schema 迁移。

### 9. Tool result settlement / 每轮文件变更事实（未移植）

| 上游路径                                                                               | 原因                                                  |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `apps/zcode-cli/packages/core/src/runtime/methods/tool-result-settlement.ts`           | 本地该文件不存在，4.0 结构不同                        |
| `apps/zcode-cli/packages/core/src/runtime/methods/turn-tools.ts`                       | `onFileMutation` / `onBatchResults` / checkpoint 登记 |
| `apps/zcode-cli/packages/core/src/runtime/helpers/turn-file-changes.ts`                | messageId / discontinuous / null 删除语义             |
| `apps/zcode-cli/packages/core/src/runtime/methods/workspace-checkpoint-persistence.ts` | checkpoint 失败降级与 Stop 收尾                       |
| `apps/zcode-cli/packages/core/src/tool/executor/*`                                     | 文件副作用记录、超时/取消边界                         |

> 这是一条贯穿 Write/Edit/ApplyPatch、checkpoint、rewind 与 ModelComplete 的事实链；本地 4.0
> 结构尚未接上 `FileMutationRecord`，需要整链移植并补 E2E。

### 10. fork edit retry / product projection / input intent（未移植）

| 上游路径                                                                                       | 原因                                   |
| ---------------------------------------------------------------------------------------------- | -------------------------------------- |
| `apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/commands/handlers/fork-edit-retry.ts` | 编辑后重试的 canonical intent 重建     |
| `apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/product-projection.ts`                | 冷恢复/延迟调用的产品投影              |
| `apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/commands/input-intent.ts`             | `inputSyntax` / replacement submission |
| `apps/zcode-cli/packages/core/src/runtime/methods/turn.ts`                                     | 已解析 sendText 不再当 slash 命令      |
| `apps/zcode-cli/packages/bootstrap/src/zcode-protocol-v4/commands/handlers/goal-compact.ts`    | compact/goal 预检复用                  |

> 本地 `TurnInputIntentMetadata` 还没有 `inputSyntax`，直接搬 turn.ts 的一行会让 CLI 的 sendText
> 语义分叉；需要先补协议字段与 bootstrap 写入点。

### 11. 桌面更新、安装器与文件关联（未移植）

| 上游路径                                                                                                                   | 原因                   |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `packages/desktop/src/main/autoUpdater.ts`、`packages/shared/src/update.ts`                                                | 官方更新服务与安装校验 |
| `scripts/windows-runtime-host/update-signature.cpp`、`scripts/test/windows-update-signature.test.mjs`                      | Windows 更新签名       |
| `packages/desktop/scripts/attachment-file-associations.mjs`、`packages/desktop/scripts/attachment-file-associations.d.mts` | 附件文件关联           |
| `packages/desktop/build/installer.nsh`、`scripts/windows-runtime-host/*`                                                   | 安装器诊断/保留文件    |
| `packages/ui/src/settings/ChromeExtensionBridgeSetting.tsx`                                                                | Chrome 扩展桥设置      |

### 12. 其它未移植

| 上游路径                                                                                          | 原因                                                                                          |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `apps/zcode-cli/packages/adapters/src/watch/*`、`patches/chokidar@4.0.3.patch`                    | 本地没有 `adapters/src/watch`；chokidar 4.0.3 只被 tsup 使用，补丁无法对应到本地技能监听      |
| `apps/zcode-cli/packages/core/src/runtime/helpers/repetition-loop.ts`、`turn-repetition-guard.ts` | 单轮重复循环中断重发；本轮只移植了“相同调用相同结果”提醒                                      |
| `apps/zcode-cli/packages/core/src/subagent/child-run-end.ts`                                      | 见第 7 条                                                                                     |
| `apps/zcode-cli/packages/dynamic-workflow/src/engine/engine-holes.ts`、`FillWorkflowHole`         | 本地没有 4.0 的留白引擎                                                                       |
| `packages/ui/src/project-sidebar/task-reveal.ts`                                                  | 见第 4 条                                                                                     |
| `packages/ui/src/v4/ConversationStatusPanel.tsx`、`SessionPane.tsx` 的 4.2 大改                   | 状态胶囊已有 4.0 版本；4.2 进一步重构了目标/计划/Git/活跃分组与图标，改动面大，需单独 UI 回归 |
| `packages/ui/src/attachment-preview/*`、`new-tab-launcher/*`                                      | 上一轮已移植，见 `upstream-v4.2-port.md`                                                      |

## 三、另一个项目如何复用

### 1. 取上游代码

```bash
git remote add upstream https://github.com/zai-org/ZCode.git
git fetch upstream 82a618d43999f50b22115cfba5d602ec2c6b9e8b --no-tags

# 只读工作树，便于逐文件对照
git worktree add ../zcode-upstream-420 82a618d43999f50b22115cfba5d602ec2c6b9e8b
```

### 2. 按文件取 4.2.0 的 diff

```bash
# 单文件
git diff a4b4445 82a618d -- apps/zcode-cli/packages/adapters/src/context/git-snapshot.ts

# 一组
git diff a4b4445 82a618d -- \
  apps/zcode-cli/packages/core/src/runtime/helpers/model-anomaly.ts \
  apps/zcode-cli/packages/core/src/runtime/methods/turn-tool-warnings.ts
```

### 3. 移植顺序建议

1. 先合契约：`contracts/src/model/index.ts`、`config/index.ts`、`events/session.events.ts`、`tools/read-pdf.ts`；
2. 再合基础服务：`shared/src/node/atomicFileLock.ts`、`adapters/src/context/git-snapshot.ts`、`logging/serialize.ts`；
3. 再合工具/运行时：memory 权限、bash `uniq`、`model-anomaly`、PDF 页数；
4. 再合 workflow 授权：`dynamic-workflow` + `dynamic-workflow-runtime` + bootstrap 两个接线文件；
5. UI 与菜单最后合：`useTheme`、`file-menu/*`、`components/ui/*`。

### 4. 注意事项

- 本地与上游包结构基本一致，但 fork 在 `872ad960` 后删除了账号/OAuth/云服务，很多 4.2.0 文件的
  import 会指向本地不存在的模块；按上面的「未移植」表先排除。
- 上游测试使用 vitest；本地主要使用 `node:test` + `tsx`。移植测试时把
  `describe/it/expect` 改为 `node:test` + `node:assert/strict`，或只保留行为断言。
- 上游 `#src/` 是内部路径别名；本地对应位置用相对路径或 `@zcode/*` 公开入口。
- `apps/zcode-cli` 的 `pnpm typecheck` 依赖 turbo 配置；本仓库直接使用
  `pnpm -r --dir apps/zcode-cli typecheck` 跑各包 `tsc --noEmit`。
- 修改了 `packages/shared` 或 `apps/zcode-cli/packages/contracts` 后，先构建对应包再跑依赖它的包
  的 typecheck，否则会读到旧 `dist`：

  ```bash
  pnpm --dir apps/zcode-cli --filter @zcode/contracts build
  pnpm --dir apps/zcode-cli --filter @zcode/dynamic-workflow build
  pnpm --dir apps/zcode-cli --filter @zcode/dynamic-workflow-runtime build
  ```

## 四、验证记录

| 检查             | 命令                                                                                                                                                                                                                                                                                                            | 结果                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 根类型检查       | `pnpm typecheck`                                                                                                                                                                                                                                                                                                | 通过                                                   |
| CLI 各包类型检查 | `pnpm -r --dir apps/zcode-cli typecheck`                                                                                                                                                                                                                                                                        | 通过（17 个包）                                        |
| Lint             | `pnpm lint`                                                                                                                                                                                                                                                                                                     | 0 error；139 warning 均为改动前既有                    |
| 架构检查         | `pnpm architecture:check --changed`                                                                                                                                                                                                                                                                             | 0 违规                                                 |
| 新增单测         | `npx tsx --test apps/zcode-cli/packages/adapters/test/git-snapshot-hardening.test.ts apps/zcode-cli/packages/core/test/model-anomaly-repeated-result.test.ts apps/zcode-cli/packages/core/test/pdf-attachment-page-limit.test.ts apps/zcode-cli/packages/dynamic-workflow/test/world-run-authorization.test.ts` | 19 项全部通过                                          |
| 格式（改动文件） | `npx oxfmt --check <改动文件>`                                                                                                                                                                                                                                                                                  | 通过                                                   |
| 格式（仓库）     | `pnpm fmt:check`                                                                                                                                                                                                                                                                                                | 基线仍有 2899 个文件未格式化；本轮未把基线失败当成通过 |

运行时未覆盖：Windows delete-pending 的真实时序（只在代码边界验证）、真实 `pdfinfo` 缺失/加密 PDF、
真实 Gemini/Google Provider（本轮未接）、worktree/远程 server/Chrome 扩展（未移植）。

## 五、后续建议

1. **子代理 parked** 是下一块最值得做的运行时修复；它影响后台 Agent 的显示与停止，需单独规格。
2. **PDF 页数上限**已接通，但 `logResolvedTurnAttachments` 还没有把 `pageCount` 写进 debug 日志；
   另一个项目如果依赖该日志，可按上游 `message-attachments.md` 补 `turn.attachments.resolved`。
3. **Google Gemini** 与 **内置供应商预设** 建议一起做，否则只加协议没有可用的内置模板。
4. **worktree 库存 / GitPane 分支比较** 依赖 `project-storage` 与 git service 的同一批改动，
   建议按「服务 → 契约 → UI」三层一起移植，不要只搬 UI。

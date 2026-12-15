# 更新日志 / Changelog

本文件由 `scripts/release/prepare-release.mjs` 自动维护：每次发布在标题下方插入一条双语条目。
This file is maintained by the release workflow; each release prepends a bilingual entry.

## v3.26.0 — 2026-12-15

## 中文

版本 **v3.26.0**（2026-12-15）

### 新功能

- 解析附件时取一次 PDF 页数并随附件保存；超过 10 页且模型可按页读取时换成 Read 分页引用文字，不再整份发送。
  - _EN:_
    - Read PDF page counts once, persist them on the attachment source, and replace PDFs over ten pages with a page-range Read reference when the model can read pages.
- 最近十个已结算工具批次内相同调用拿到相同结果时提醒模型一次，轮询类工具豁免。
  - _EN:_
    - Detect the same call returning the same result within the last ten settled tool batches and inject one reminder, with polling tools exempted.

### 问题修复

- 按工作区与路径缓存关联应用、按文件类型预留占位行，并吞掉布局变化后落在移动项上的指针点击，避免打开方式菜单误点。
  - _EN:_
    - Cache associated applications per workspace and path, reserve slots by file type, and swallow pointer clicks on items that moved during layout changes.
- 订阅根节点已应用的主题 class，系统外观切换时 memo 内容会跟着更新，不再停在旧配色。
  - _EN:_
    - Subscribe to the applied root theme class so memoized content updates when the OS appearance changes under the system theme.
- 引擎在落 journal 和派发之前核验 world.run 命令集，未声明命令以 UndeclaredWorldRun 失败，堵住绕过 lowering 的宿主管道。
  - _EN:_
    - The engine now rejects world.run requests outside the compiled command set before journaling or dispatch, failing the run with UndeclaredWorldRun.
- uniq 改用安全参数表，拒绝第二个位置参数输出文件、未知选项和未引用通配符，避免 Build 免审批写盘。
  - _EN:_
    - uniq now uses a safe flag table and rejects a second positional output file, unknown options, and unquoted glob expansions.
- 前台写 memory 统一走 build/plan 权限判定；hook 改写到 memory 目录仍会重新确认，堵住零弹窗改写 MEMORY.md。
  - _EN:_
    - Foreground Write/Edit into memory now follows normal build/plan permission checks; hook rewrites into memory still require confirmation.
- 单个读不出的用户技能条目不再清空整个技能根；超长 description 截断后继续加载，不再丢弃整个技能。
  - _EN:_
    - A single unreadable user skill entry no longer empties the whole root, and over-long descriptions are truncated instead of dropping the skill.
- 识别 OpenCode Go 的 /inference/go/ 入口并发送会话头，避免 MissingSessionID。
  - _EN:_
    - Send the OpenCode session header for /inference/go/ paths, which otherwise return MissingSessionID.
- 保留空或格式错误 API Key 的 runtime 归因，不再误重建为供应商业务错误。
  - _EN:_
    - Preserve runtime attribution for empty or malformed API keys and stop rebuilding them as provider business errors.
- 日志脱敏保留模型用量与预算计数键，真正凭据键仍删除。
  - _EN:_
    - Keep model usage and budget counter keys in logs while still redacting real credential keys.
- 自动 git 从 PATH 取绝对路径、丢弃继承的 GIT_* 选择变量、关闭 fsmonitor/hooks/filter driver，探测不确定时 fail-closed。
  - _EN:_
    - Resolve git from PATH, drop inherited GIT_* selection variables, disable fsmonitor/hooks/filter drivers, and fail closed when filter probing is inconclusive.
- Windows 建锁目录遇到 EPERM/EACCES 时按锁竞争等待，避免 delete-pending 让整轮模型请求失败。
  - _EN:_
    - Treat Windows EPERM/EACCES while creating the lock directory as lock contention, so a delete-pending lock no longer fails a model turn.

### 文档

- 新增 4.2.0 修复移植明细和可直接交给另一个项目的交接清单。
  - _EN:_
    - Add a detailed port record and a standalone handoff checklist for another project.


## English

Release **v3.26.0** (2026-12-15)

### Features

- Read PDF page counts once, persist them on the attachment source, and replace PDFs over ten pages with a page-range Read reference when the model can read pages.
  - _中文：_
    - 解析附件时取一次 PDF 页数并随附件保存；超过 10 页且模型可按页读取时换成 Read 分页引用文字，不再整份发送。
- Detect the same call returning the same result within the last ten settled tool batches and inject one reminder, with polling tools exempted.
  - _中文：_
    - 最近十个已结算工具批次内相同调用拿到相同结果时提醒模型一次，轮询类工具豁免。

### Fixes

- Cache associated applications per workspace and path, reserve slots by file type, and swallow pointer clicks on items that moved during layout changes.
  - _中文：_
    - 按工作区与路径缓存关联应用、按文件类型预留占位行，并吞掉布局变化后落在移动项上的指针点击，避免打开方式菜单误点。
- Subscribe to the applied root theme class so memoized content updates when the OS appearance changes under the system theme.
  - _中文：_
    - 订阅根节点已应用的主题 class，系统外观切换时 memo 内容会跟着更新，不再停在旧配色。
- The engine now rejects world.run requests outside the compiled command set before journaling or dispatch, failing the run with UndeclaredWorldRun.
  - _中文：_
    - 引擎在落 journal 和派发之前核验 world.run 命令集，未声明命令以 UndeclaredWorldRun 失败，堵住绕过 lowering 的宿主管道。
- uniq now uses a safe flag table and rejects a second positional output file, unknown options, and unquoted glob expansions.
  - _中文：_
    - uniq 改用安全参数表，拒绝第二个位置参数输出文件、未知选项和未引用通配符，避免 Build 免审批写盘。
- Foreground Write/Edit into memory now follows normal build/plan permission checks; hook rewrites into memory still require confirmation.
  - _中文：_
    - 前台写 memory 统一走 build/plan 权限判定；hook 改写到 memory 目录仍会重新确认，堵住零弹窗改写 MEMORY.md。
- A single unreadable user skill entry no longer empties the whole root, and over-long descriptions are truncated instead of dropping the skill.
  - _中文：_
    - 单个读不出的用户技能条目不再清空整个技能根；超长 description 截断后继续加载，不再丢弃整个技能。
- Send the OpenCode session header for /inference/go/ paths, which otherwise return MissingSessionID.
  - _中文：_
    - 识别 OpenCode Go 的 /inference/go/ 入口并发送会话头，避免 MissingSessionID。
- Preserve runtime attribution for empty or malformed API keys and stop rebuilding them as provider business errors.
  - _中文：_
    - 保留空或格式错误 API Key 的 runtime 归因，不再误重建为供应商业务错误。
- Keep model usage and budget counter keys in logs while still redacting real credential keys.
  - _中文：_
    - 日志脱敏保留模型用量与预算计数键，真正凭据键仍删除。
- Resolve git from PATH, drop inherited GIT_* selection variables, disable fsmonitor/hooks/filter drivers, and fail closed when filter probing is inconclusive.
  - _中文：_
    - 自动 git 从 PATH 取绝对路径、丢弃继承的 GIT_* 选择变量、关闭 fsmonitor/hooks/filter driver，探测不确定时 fail-closed。
- Treat Windows EPERM/EACCES while creating the lock directory as lock contention, so a delete-pending lock no longer fails a model turn.
  - _中文：_
    - Windows 建锁目录遇到 EPERM/EACCES 时按锁竞争等待，避免 delete-pending 让整轮模型请求失败。

### Documentation

- Add a detailed port record and a standalone handoff checklist for another project.
  - _中文：_
    - 新增 4.2.0 修复移植明细和可直接交给另一个项目的交接清单。


---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.25.0...v3.26.0

## v3.25.0 — 2026-12-08

## 中文

版本 **v3.25.0**（2026-12-08）

### 新功能

- 移植 4.2.0 新标签页启动器与附件预览侧栏

## English

Release **v3.25.0** (2026-12-08)

### Features

- 移植 4.2.0 新标签页启动器与附件预览侧栏

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.24.3...v3.25.0

## v3.24.3 — 2026-12-06

## 中文

版本 **v3.24.3**（2026-12-06）

### 文档

- 补上上游与本仓库的地址，便于其他 Agent 直接检索对照

## English

Release **v3.24.3** (2026-12-06)

### Documentation

- 补上上游与本仓库的地址，便于其他 Agent 直接检索对照

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.24.2...v3.24.3

## v3.24.2 — 2026-12-06

## 中文

版本 **v3.24.2**（2026-12-06）

### 文档

- 新增 4.0 移植清单（新增功能 / 修复问题 / 未移植）

## English

Release **v3.24.2** (2026-12-06)

### Documentation

- 新增 4.0 移植清单（新增功能 / 修复问题 / 未移植）

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.24.1...v3.24.2

## v3.24.1 — 2026-12-06

## 中文

版本 **v3.24.1**（2026-12-06）

### 文档

- 收口本轮移植，记录剩余子系统的依赖顺序

## English

Release **v3.24.1** (2026-12-06)

### Documentation

- 收口本轮移植，记录剩余子系统的依赖顺序

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.24.0...v3.24.1

## v3.24.0 — 2026-12-06

## 中文

版本 **v3.24.0**（2026-12-06）

### 新功能

- 「在文件管理器中显示」直达文件而非只开目录
- 预览面板图片内容升级为上游 4.0 实现
- 图片预览接入编辑器，改用上游 4.0 的预览面实现
- 移植图片预览编辑器与文件应用菜单模块
- 移植 assistant 内容块顺序（blockIndex）规则

### 问题修复

- 命令缓存按 authority 隔离，同 home 的多台远端不再串数据
- 移植上游 4.0 的四个依赖补丁（XSS、内存泄漏、性能、外链绕过）
- 图片文件提及保留真实目标，可在消息里点开预览

### 文档

- 汇总 22 批移植成果、11 条已修缺陷与剩余子系统依赖链
- 补齐第 15-17 批（blockIndex、图片预览编辑器）

## English

Release **v3.24.0** (2026-12-06)

### Features

- 「在文件管理器中显示」直达文件而非只开目录
- 预览面板图片内容升级为上游 4.0 实现
- 图片预览接入编辑器，改用上游 4.0 的预览面实现
- 移植图片预览编辑器与文件应用菜单模块
- 移植 assistant 内容块顺序（blockIndex）规则

### Fixes

- 命令缓存按 authority 隔离，同 home 的多台远端不再串数据
- 移植上游 4.0 的四个依赖补丁（XSS、内存泄漏、性能、外链绕过）
- 图片文件提及保留真实目标，可在消息里点开预览

### Documentation

- 汇总 22 批移植成果、11 条已修缺陷与剩余子系统依赖链
- 补齐第 15-17 批（blockIndex、图片预览编辑器）

---

10 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

10 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.23.0...v3.24.0

## v3.23.0 — 2026-12-06

## 中文

版本 **v3.23.0**（2026-12-06）

### 新功能

- 移植上游 4.0 的 SQLite 迁移基础设施
- 移植上游 4.0 的会话控制契约包
- 补上游原版快捷键键帽，替换临时 Kbd 替代
- 新增会话工具的只读展示模块
- 工具卡补 web-fetch 渲染器与命令展开入口
- 工具卡移植上游 4.0 的进度条与展示能力装配
- 子代理支持停止，复用现有 cancelBackgroundWork
- 活跃胶囊纳入子代理运行项
- 合并面板补齐供应商两级导航与触发器过渡
- 移植上游 4.0 的思考档位滑块与发送后状态胶囊

### 问题修复

- 识别 Claude 风格 `"问题"="答案"` 的 AskUserQuestion 结果
- display 装饰载荷解析失败不再拖垮整帧
- OpenAI 加密推理的跨模型剔除与拒绝修复
- 签名修复后不再每轮重发被判失效的 reasoning

### 文档

- 补齐第 9-14 批（三条真实修复 + session-control + sqlite-migrations）
- 补充第 6-8 批，并列出整块未移植功能与真实未修 bug
- 记录第 5 批（工具卡进度条与展示能力装配）
- 记录第 4 批（子代理停止）并说明与上游 executionId 方案的差异
- 补充第 2、3 批（供应商导航、子代理活跃项）与 stopControl 待办
- 记录上游 4.0 第一批移植（来源、功能、文件、进度与取舍）

## English

Release **v3.23.0** (2026-12-06)

### Features

- 移植上游 4.0 的 SQLite 迁移基础设施
- 移植上游 4.0 的会话控制契约包
- 补上游原版快捷键键帽，替换临时 Kbd 替代
- 新增会话工具的只读展示模块
- 工具卡补 web-fetch 渲染器与命令展开入口
- 工具卡移植上游 4.0 的进度条与展示能力装配
- 子代理支持停止，复用现有 cancelBackgroundWork
- 活跃胶囊纳入子代理运行项
- 合并面板补齐供应商两级导航与触发器过渡
- 移植上游 4.0 的思考档位滑块与发送后状态胶囊

### Fixes

- 识别 Claude 风格 `"问题"="答案"` 的 AskUserQuestion 结果
- display 装饰载荷解析失败不再拖垮整帧
- OpenAI 加密推理的跨模型剔除与拒绝修复
- 签名修复后不再每轮重发被判失效的 reasoning

### Documentation

- 补齐第 9-14 批（三条真实修复 + session-control + sqlite-migrations）
- 补充第 6-8 批，并列出整块未移植功能与真实未修 bug
- 记录第 5 批（工具卡进度条与展示能力装配）
- 记录第 4 批（子代理停止）并说明与上游 executionId 方案的差异
- 补充第 2、3 批（供应商导航、子代理活跃项）与 stopControl 待办
- 记录上游 4.0 第一批移植（来源、功能、文件、进度与取舍）

---

20 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

20 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.22.2...v3.23.0

## v3.22.2 — 2026-12-02

## 中文

版本 **v3.22.2**（2026-12-02）

### 其它变更

- 支持 workflow_dispatch 跳过 macOS，只发布 Windows
  - _EN:_
    - Add a skip_macos workflow_dispatch input and relax finalize's job condition

## English

Release **v3.22.2** (2026-12-02)

### Other Changes

- Add a skip_macos workflow_dispatch input and relax finalize's job condition
  - _中文：_
    - 支持 workflow_dispatch 跳过 macOS，只发布 Windows

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.22.1...v3.22.2

## v3.22.1 — 2026-12-02

## 中文

版本 **v3.22.1**（2026-12-02）

### 问题修复

- Windows zip 解压改用系统 bsdtar，修复 PS7 下发布构建失败
  - _EN:_
    - Extract Windows zip archives with the built-in bsdtar instead of PowerShell

## English

Release **v3.22.1** (2026-12-02)

### Fixes

- Extract Windows zip archives with the built-in bsdtar instead of PowerShell
  - _中文：_
    - Windows zip 解压改用系统 bsdtar，修复 PS7 下发布构建失败

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.22.0...v3.22.1

## v3.22.0 — 2026-12-02

## 中文

版本 **v3.22.0**（2026-12-02）

### 新功能

- 后台子代理的 outputFile 结构化索引，冷恢复真正生效
  - _EN:_
    - Persist a structured { agentId, outputFile } index on background Agent tool
- renderer 崩溃或 React 根错误后提供「重启应用」
  - _EN:_
    - Offer a manual "Restart app" path after a business-window renderer crash or
- SendMessage 在 registry 未命中时从磁盘 metadata 冷恢复子代理
  - _EN:_
    - Add a disk-based cold restore path to SendMessage: when the runtime registry

### 问题修复

- 权限配置按收紧/放宽分方向合并，网络与存储按键合并
  - _EN:_
    - Merge permission by direction — deny lists union across layers, escalation
- 安装事务进行中不再把 backup 当插件执行根
  - _EN:_
    - Prefer the committed target directory over the rollback backup while an
- compact 后补回 todo 列表，模型不再遗忘运行中的任务
  - _EN:_
    - Append a todo_reminder attachment after a full compact so the model keeps the
- 工具结果的可见状态与模型侧 is_error 保持一致
  - _EN:_
    - Derive the persisted tool-part status from the same isError verdict the model
- Read 快照改存正文哈希，长会话不再因 tool metadata 膨胀
  - _EN:_
    - Store only contentSha256 (UTF-16LE) in the persisted read-file-state snapshot
- 同 workspace 新建任务后立即发送，不再误走 retiring 的预热会话
  - _EN:_
    - Record whether the readiness status was written while the gate was enabled,
- MCP 开关落盘失败不再翻转本地状态，同名优先级与 CLI 对齐
  - _EN:_
    - Roll back the local toggle state when persisting the MCP enabled override
- 配置层合并时嵌套字段不再整体替换
  - _EN:_
    - Merge nested config fields key-wise instead of letting the higher layer's
- 文件监听移出 Host 主线程，一次卡住的 open 不再停住全部 RPC
  - _EN:_
    - Move fs.watch setup and callbacks into a per-watcher worker thread so a
- 划词浮层跟随滚动，不再一滚就消失
  - _EN:_
    - Reposition the text-selection tooltip on scroll instead of closing it, keep
- @ 面板不再被后台候选刷新拉回开头
  - _EN:_
    - Only scroll the mention panel back to the selected row when the selection
- 可恢复的工具输入错误统一带 tool_use_error 信封
  - _EN:_
    - Wrap recoverable ToolExecutionFailed errors in the tool_use_error envelope
- 工具结果的 is_error 冷恢复后不再丢失
  - _EN:_
    - Persist the live is_error verdict on completed tool parts and read it back
- 已结束的后台任务不再补写 Started，避免投影卡在运行中
  - _EN:_
    - Skip BackgroundTaskStarted when the registry entry is already terminal right
- Read 的范围参数先修正再校验
  - _EN:_
    - Coerce common range-parameter mistakes (single-element arrays, numeric
- 非法 JSON 参数不再被当成空对象执行
  - _EN:_
    - Mark tool input that failed JSON parsing instead of silently degrading to
- 未知工具的错误带上可操作建议
  - _EN:_
    - Append an actionable hint to Tool-not-found errors: point Grep/Glob at the
- providerCode 只接受码值形状，整段脚本不再被当成业务码
  - _EN:_
    - Gate provider business codes on a code-shaped pattern so a multi-line
- 项目配置不再能拖垮用户配置或注入插件选项
  - _EN:_
    - Normalize an empty hook matcher, strip project-level plugins.options at
- 标题每个会话只生成一次，冷恢复后不再覆盖
  - _EN:_
    - Drop "generated" from the title CAS expected sources so a cold-resumed
- compact 摘要不再被替换串语法改写
  - _EN:_
    - Format the compact summary with a replacer function instead of a template
- 重试等待纳入准入冷却，避免主循环把重试预算烧在限流期
  - _EN:_
    - Port the admission-cooldown retry fix from upstream a4b4445. The
- Windows 无 Git Bash 时回落 CMD，并让模型看到 cmd.exe
  - _EN:_
    - Port the Windows shell selection fix from upstream a4b4445. Without Git

### 其它变更

- 冷恢复测试删临时目录前等待后台 resume 落定

## English

Release **v3.22.0** (2026-12-02)

### Features

- Persist a structured { agentId, outputFile } index on background Agent tool
  - _中文：_
    - 后台子代理的 outputFile 结构化索引，冷恢复真正生效
- Offer a manual "Restart app" path after a business-window renderer crash or
  - _中文：_
    - renderer 崩溃或 React 根错误后提供「重启应用」
- Add a disk-based cold restore path to SendMessage: when the runtime registry
  - _中文：_
    - SendMessage 在 registry 未命中时从磁盘 metadata 冷恢复子代理

### Fixes

- Merge permission by direction — deny lists union across layers, escalation
  - _中文：_
    - 权限配置按收紧/放宽分方向合并，网络与存储按键合并
- Prefer the committed target directory over the rollback backup while an
  - _中文：_
    - 安装事务进行中不再把 backup 当插件执行根
- Append a todo_reminder attachment after a full compact so the model keeps the
  - _中文：_
    - compact 后补回 todo 列表，模型不再遗忘运行中的任务
- Derive the persisted tool-part status from the same isError verdict the model
  - _中文：_
    - 工具结果的可见状态与模型侧 is_error 保持一致
- Store only contentSha256 (UTF-16LE) in the persisted read-file-state snapshot
  - _中文：_
    - Read 快照改存正文哈希，长会话不再因 tool metadata 膨胀
- Record whether the readiness status was written while the gate was enabled,
  - _中文：_
    - 同 workspace 新建任务后立即发送，不再误走 retiring 的预热会话
- Roll back the local toggle state when persisting the MCP enabled override
  - _中文：_
    - MCP 开关落盘失败不再翻转本地状态，同名优先级与 CLI 对齐
- Merge nested config fields key-wise instead of letting the higher layer's
  - _中文：_
    - 配置层合并时嵌套字段不再整体替换
- Move fs.watch setup and callbacks into a per-watcher worker thread so a
  - _中文：_
    - 文件监听移出 Host 主线程，一次卡住的 open 不再停住全部 RPC
- Reposition the text-selection tooltip on scroll instead of closing it, keep
  - _中文：_
    - 划词浮层跟随滚动，不再一滚就消失
- Only scroll the mention panel back to the selected row when the selection
  - _中文：_
    - @ 面板不再被后台候选刷新拉回开头
- Wrap recoverable ToolExecutionFailed errors in the tool_use_error envelope
  - _中文：_
    - 可恢复的工具输入错误统一带 tool_use_error 信封
- Persist the live is_error verdict on completed tool parts and read it back
  - _中文：_
    - 工具结果的 is_error 冷恢复后不再丢失
- Skip BackgroundTaskStarted when the registry entry is already terminal right
  - _中文：_
    - 已结束的后台任务不再补写 Started，避免投影卡在运行中
- Coerce common range-parameter mistakes (single-element arrays, numeric
  - _中文：_
    - Read 的范围参数先修正再校验
- Mark tool input that failed JSON parsing instead of silently degrading to
  - _中文：_
    - 非法 JSON 参数不再被当成空对象执行
- Append an actionable hint to Tool-not-found errors: point Grep/Glob at the
  - _中文：_
    - 未知工具的错误带上可操作建议
- Gate provider business codes on a code-shaped pattern so a multi-line
  - _中文：_
    - providerCode 只接受码值形状，整段脚本不再被当成业务码
- Normalize an empty hook matcher, strip project-level plugins.options at
  - _中文：_
    - 项目配置不再能拖垮用户配置或注入插件选项
- Drop "generated" from the title CAS expected sources so a cold-resumed
  - _中文：_
    - 标题每个会话只生成一次，冷恢复后不再覆盖
- Format the compact summary with a replacer function instead of a template
  - _中文：_
    - compact 摘要不再被替换串语法改写
- Port the admission-cooldown retry fix from upstream a4b4445. The
  - _中文：_
    - 重试等待纳入准入冷却，避免主循环把重试预算烧在限流期
- Port the Windows shell selection fix from upstream a4b4445. Without Git
  - _中文：_
    - Windows 无 Git Bash 时回落 CMD，并让模型看到 cmd.exe

### Other Changes

- 冷恢复测试删临时目录前等待后台 resume 落定

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.21.0...v3.22.0

## v3.21.0 — 2026-11-04

## 中文

版本 **v3.21.0**（2026-11-04）

### 新功能

- 清空会话记录改为只隐藏显示：写入显示边界，消息数据一条不删，runtime 不重建，模型上下文完整保留。
  - _EN:_
    - Change "Clear chat history" to hide the transcript instead of deleting it. Messages are kept, the runtime is not restarted, and the model context stays intact — only the conversation projection hides rows before the boundary.

### 问题修复

- 修复清空会话记录必然失败：pinned 检查把正在执行的命令自身当作并发写入，活会话恒判忙，冷会话则被拒为 sessionNotFound。
  - _EN:_
    - Fix "clear chat history" always failing. The pin check counted the running command itself as a concurrent writer, so live sessions were always reported busy, and cold sessions were rejected as not found.

## English

Release **v3.21.0** (2026-11-04)

### Features

- Change "Clear chat history" to hide the transcript instead of deleting it. Messages are kept, the runtime is not restarted, and the model context stays intact — only the conversation projection hides rows before the boundary.
  - _中文：_
    - 清空会话记录改为只隐藏显示：写入显示边界，消息数据一条不删，runtime 不重建，模型上下文完整保留。

### Fixes

- Fix "clear chat history" always failing. The pin check counted the running command itself as a concurrent writer, so live sessions were always reported busy, and cold sessions were rejected as not found.
  - _中文：_
    - 修复清空会话记录必然失败：pinned 检查把正在执行的命令自身当作并发写入，活会话恒判忙，冷会话则被拒为 sessionNotFound。

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.20.0...v3.21.0

## v3.20.0 — 2026-11-03

## 中文

版本 **v3.20.0**（2026-11-03）

### 新功能

- 任务菜单新增「清空会话记录」，只删除 message/part，保留任务行、标题、置顶/归档，清空后会话仍可继续对话。
  - _EN:_
    - Add "Clear chat history" to the task menu. It removes message/part rows only and keeps the task row, title, pin and archive state, so the session stays usable with an empty model context.

### 问题修复

- 生产包 preload 不再注入 keepNames。executeInMainWorld 把函数体送进主世界执行，注入的 __name 在主世界不存在，导致生产包报错并加载失败。
  - _EN:_
    - Stop injecting keepNames into the preload bundle. executeInMainWorld serializes the function body into the main world, where the injected __name helper is undefined, so production builds threw "c is not defined".

### 性能

- 轮次导航的历史补拉改到空闲期执行，切换会话先渲染尾部窗口，长会话不再因一次性加载全部历史而卡顿。
  - _EN:_
    - Defer the turn-navigator history prefetch to idle time so switching sessions renders the tail window first. Long conversations no longer stall while the full history is pulled into the renderer.

## English

Release **v3.20.0** (2026-11-03)

### Features

- Add "Clear chat history" to the task menu. It removes message/part rows only and keeps the task row, title, pin and archive state, so the session stays usable with an empty model context.
  - _中文：_
    - 任务菜单新增「清空会话记录」，只删除 message/part，保留任务行、标题、置顶/归档，清空后会话仍可继续对话。

### Fixes

- Stop injecting keepNames into the preload bundle. executeInMainWorld serializes the function body into the main world, where the injected __name helper is undefined, so production builds threw "c is not defined".
  - _中文：_
    - 生产包 preload 不再注入 keepNames。executeInMainWorld 把函数体送进主世界执行，注入的 __name 在主世界不存在，导致生产包报错并加载失败。

### Performance

- Defer the turn-navigator history prefetch to idle time so switching sessions renders the tail window first. Long conversations no longer stall while the full history is pulled into the renderer.
  - _中文：_
    - 轮次导航的历史补拉改到空闲期执行，切换会话先渲染尾部窗口，长会话不再因一次性加载全部历史而卡顿。

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.19.4...v3.20.0

## v3.19.4 — 2026-11-03

## 中文

版本 **v3.19.4**（2026-11-03）

### 问题修复

- 引导降级或 stale 时给出反馈并重试

### 其它变更

- macOS runner 迁移到 macos-26

## English

Release **v3.19.4** (2026-11-03)

### Fixes

- 引导降级或 stale 时给出反馈并重试

### Other Changes

- macOS runner 迁移到 macos-26

---

2 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

2 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.19.3...v3.19.4

## v3.19.3 — 2026-11-02

## 中文

版本 **v3.19.3**（2026-11-02）

### 问题修复

- 修复提示气泡遮挡并增加队列快捷键

## English

Release **v3.19.3** (2026-11-02)

### Fixes

- 修复提示气泡遮挡并增加队列快捷键

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.19.2...v3.19.3

## v3.19.2 — 2026-11-02

## 中文

版本 **v3.19.2**（2026-11-02）

### 问题修复

- 移除语音输入功能

## English

Release **v3.19.2** (2026-11-02)

### Fixes

- 移除语音输入功能

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.19.1...v3.19.2

## v3.19.1 — 2026-11-02

## 中文

版本 **v3.19.1**（2026-11-02）

### 问题修复

- 语音输入默认关闭并增加设置开关与国内下载源

## English

Release **v3.19.1** (2026-11-02)

### Fixes

- 语音输入默认关闭并增加设置开关与国内下载源

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.19.0...v3.19.1

## v3.19.0 — 2026-11-01

## 中文

版本 **v3.19.0**（2026-11-01）

### 新功能

- 新增本地流式语音输入，边说边出字，音频不上传云端。
  - _EN:_
    - Local streaming voice input in the composer: partial text appears as you speak and stays local.

## English

Release **v3.19.0** (2026-11-01)

### Features

- Local streaming voice input in the composer: partial text appears as you speak and stays local.
  - _中文：_
    - 新增本地流式语音输入，边说边出字，音频不上传云端。

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.18.0...v3.19.0

## v3.18.0 — 2026-11-01

## 中文

版本 **v3.18.0**（2026-11-01）

### 新功能

- 队列消息新增「引导」按钮，可在当前任务的下一次工具调用后运行，不中断本轮。
  - _EN:_
    - Queued messages now offer a Guide action that steers the input into the current run at its next tool call without interrupting it.

### 文档

- 中英文 README 的产品名统一为 Yoyo Code，并修正过时的数据目录与安装目录。
  - _EN:_
    - Both READMEs now use the Yoyo Code name, replace upstream community links with this repository, and document the .yoyo-code data and install directories.

### 其它变更

- macOS 14 runner 镜像退役导致发布任务被取消，Release 工作流迁移到 macos-15。
  - _EN:_
    - macOS 14 runner images are being retired, so the release workflow now builds on macos-15.

## English

Release **v3.18.0** (2026-11-01)

### Features

- Queued messages now offer a Guide action that steers the input into the current run at its next tool call without interrupting it.
  - _中文：_
    - 队列消息新增「引导」按钮，可在当前任务的下一次工具调用后运行，不中断本轮。

### Documentation

- Both READMEs now use the Yoyo Code name, replace upstream community links with this repository, and document the .yoyo-code data and install directories.
  - _中文：_
    - 中英文 README 的产品名统一为 Yoyo Code，并修正过时的数据目录与安装目录。

### Other Changes

- macOS 14 runner images are being retired, so the release workflow now builds on macos-15.
  - _中文：_
    - macOS 14 runner 镜像退役导致发布任务被取消，Release 工作流迁移到 macos-15。

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.17.0...v3.18.0

## v3.17.0 — 2026-11-01

## 中文

版本 **v3.17.0**（2026-11-01）

### 新功能

- 通用执行可请求只保留每路输出最后 n 字节，长输出场景不必把全文塞进上下文；未请求时结果形状不变。
  - 尾部按块保存、结算时一次拼接，与 inline 截断和进程退出行为互不影响。
  - _EN:_
    - Generic executions can request the last n bytes of each stream, so long outputs no longer have to be fed into the context in full; the result shape is unchanged when not requested.
    - The tail is kept in chunks and joined once at settlement, independent of the inline cap and process exit.

### 问题修复

- 修复 SQLite 事务内 await 让其他会话写入混入同一连接事务、并被 fork 回滚一起撤销的问题，重启后会导致会话与历史丢失。
  - 会话存储内部仓库改为同步，新增并发写入 + 提交前故障注入的回归测试。
  - _EN:_
    - Fixed awaits inside DatabaseSync transactions that let other sessions' writes join the same connection transaction and be erased by a fork rollback, losing sessions and history after restart.
    - Session-store repositories are synchronous again, covered by a concurrent write plus pre-commit fault-injection regression.

## English

Release **v3.17.0** (2026-11-01)

### Features

- Generic executions can request the last n bytes of each stream, so long outputs no longer have to be fed into the context in full; the result shape is unchanged when not requested.
  - The tail is kept in chunks and joined once at settlement, independent of the inline cap and process exit.
  - _中文：_
    - 通用执行可请求只保留每路输出最后 n 字节，长输出场景不必把全文塞进上下文；未请求时结果形状不变。
    - 尾部按块保存、结算时一次拼接，与 inline 截断和进程退出行为互不影响。

### Fixes

- Fixed awaits inside DatabaseSync transactions that let other sessions' writes join the same connection transaction and be erased by a fork rollback, losing sessions and history after restart.
  - Session-store repositories are synchronous again, covered by a concurrent write plus pre-commit fault-injection regression.
  - _中文：_
    - 修复 SQLite 事务内 await 让其他会话写入混入同一连接事务、并被 fork 回滚一起撤销的问题，重启后会导致会话与历史丢失。
    - 会话存储内部仓库改为同步，新增并发写入 + 提交前故障注入的回归测试。

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.16.0...v3.17.0

## v3.16.0 — 2026-10-21

## 中文

版本 **v3.16.0**（2026-10-21）

### 新功能

- 用 models.dev 补全推理等级取值
  - _EN:_
    - Reasoning levels could not be determined accurately: /models only says which parameters are supported, never which levels are allowed, and the built-in catalog matches by model name so it misses new models. Sending a wrong level is an immediate 400, not a graceful degradation.
    - models.dev provides a precise source: 9087 models, 6768 flagged as reasoning, 5581 with reasoning_options (effort 4414, budget_tokens 622, toggle 1446). It is keyed per gateway and the allowed set genuinely differs between gateways for the same canonical model, so matching is exact only: identical Base URL first, then providerId, then templateId, with no host or model-name fuzzy matching.
    - The api.json response is compressed into a slim index (669KB from 6MB) and cached for 24h under the app config dir, using the Host network transport so proxy, enterprise CA and no_proxy apply. HTTPS only, with a timeout, body cap, atomic write and single-flight refresh; a failed refresh falls back to the previous cache.
    - Only the values are filled in from models.dev, never the map: models.dev does not name the request parameter, so which field is written is still decided by the built-in family map. Reasoning is included in the existing "no evidence" notice, and no fallback levels are ever invented, since guessing one produces a 400.

### 问题修复

- 400/422 时带出 provider 自己的拒绝原因
  - _EN:_
    - Generating a commit message failed with HTTP 400, but the failure classifier only said "Provider rejected the model request." and discarded the response body, leaving no clue for the user or the log.
    - The provider's own explanation is now extracted from the APICallError response body (error.message / message / detail / msg, plain text included), truncated to 240 characters and appended to the message. HTML error pages are skipped, since a reverse-proxy page is not an explanation.
    - The surfaced failure now names the parameter to fix instead of leaving the user with a bare "rejected".
- 生成提交消息失败时暴露底层原因并落盘
  - _EN:_
    - The previous version collapsed every request failure into a generic message and kept the underlying error only in detail, so neither the user nor a log reader could tell what failed. The original error is now included in the dialog message and logged at error level on the host side, where logs actually persist in production builds.
    - Also removes the duplicated full stop that appeared as "failed.." after formatting.
- 绕开 PowerShell 7.6 中文更新提示的启动崩溃
  - _EN:_
    - PowerShell 7.6.x fail-fasts at startup inside its update notification. ShowUpdateNotification computes padding only from the localized template's line lengths (line1Length - line2Length + releaseTag.Length), with no console width involved; the Chinese template's second and third lines are longer than the first, so the value goes negative and PadRight throws. That is why the reported value was always the same -17.
    - PowerShell exposes POWERSHELL_UPDATECHECK=Off, which disables that notification. It is now injected only on Windows when the resolved shell is pwsh, only when the user has not set it, and only for the terminal child process.
    - Two unrelated but sound guards are kept: PTY geometry is clamped to 20x3 so ConPTY never receives zero columns, and the initial fit is skipped below 320x120 so the PTY starts at 80x24 instead of a few columns. PTY creation now logs at lifecycle level, because renderer info logs are no-ops in production builds.
- 生成提交消息改用当前会话选中的模型，并显示真实失败原因
  - _EN:_
    - Commit-message generation used the Host's global default model rather than the model selected in the conversation, because the composer's picker only writes per-scope draft and session state and never updates the global default. When no provider was executable the default was missing entirely and generation failed outright.
    - The composer's current selection is now sent with the request (selection on GitGenerateCommitMessageRequest) and preferred by the generator, falling back to the global default only when absent. The renderer reads the selection through a callback at click time rather than lifting draft state into props.
    - The dialog now shows the real failure reason instead of a single generic message, so a missing model, a failed request and non-Conventional output are distinguishable.
    - Added 5 regression tests covering the preference order, option preservation, fallback, model-unavailable and invalid-output paths.

## English

Release **v3.16.0** (2026-10-21)

### Features

- Reasoning levels could not be determined accurately: /models only says which parameters are supported, never which levels are allowed, and the built-in catalog matches by model name so it misses new models. Sending a wrong level is an immediate 400, not a graceful degradation.
  - models.dev provides a precise source: 9087 models, 6768 flagged as reasoning, 5581 with reasoning_options (effort 4414, budget_tokens 622, toggle 1446). It is keyed per gateway and the allowed set genuinely differs between gateways for the same canonical model, so matching is exact only: identical Base URL first, then providerId, then templateId, with no host or model-name fuzzy matching.
  - The api.json response is compressed into a slim index (669KB from 6MB) and cached for 24h under the app config dir, using the Host network transport so proxy, enterprise CA and no_proxy apply. HTTPS only, with a timeout, body cap, atomic write and single-flight refresh; a failed refresh falls back to the previous cache.
  - Only the values are filled in from models.dev, never the map: models.dev does not name the request parameter, so which field is written is still decided by the built-in family map. Reasoning is included in the existing "no evidence" notice, and no fallback levels are ever invented, since guessing one produces a 400.
  - _中文：_
    - 用 models.dev 补全推理等级取值

### Fixes

- Generating a commit message failed with HTTP 400, but the failure classifier only said "Provider rejected the model request." and discarded the response body, leaving no clue for the user or the log.
  - The provider's own explanation is now extracted from the APICallError response body (error.message / message / detail / msg, plain text included), truncated to 240 characters and appended to the message. HTML error pages are skipped, since a reverse-proxy page is not an explanation.
  - The surfaced failure now names the parameter to fix instead of leaving the user with a bare "rejected".
  - _中文：_
    - 400/422 时带出 provider 自己的拒绝原因
- The previous version collapsed every request failure into a generic message and kept the underlying error only in detail, so neither the user nor a log reader could tell what failed. The original error is now included in the dialog message and logged at error level on the host side, where logs actually persist in production builds.
  - Also removes the duplicated full stop that appeared as "failed.." after formatting.
  - _中文：_
    - 生成提交消息失败时暴露底层原因并落盘
- PowerShell 7.6.x fail-fasts at startup inside its update notification. ShowUpdateNotification computes padding only from the localized template's line lengths (line1Length - line2Length + releaseTag.Length), with no console width involved; the Chinese template's second and third lines are longer than the first, so the value goes negative and PadRight throws. That is why the reported value was always the same -17.
  - PowerShell exposes POWERSHELL_UPDATECHECK=Off, which disables that notification. It is now injected only on Windows when the resolved shell is pwsh, only when the user has not set it, and only for the terminal child process.
  - Two unrelated but sound guards are kept: PTY geometry is clamped to 20x3 so ConPTY never receives zero columns, and the initial fit is skipped below 320x120 so the PTY starts at 80x24 instead of a few columns. PTY creation now logs at lifecycle level, because renderer info logs are no-ops in production builds.
  - _中文：_
    - 绕开 PowerShell 7.6 中文更新提示的启动崩溃
- Commit-message generation used the Host's global default model rather than the model selected in the conversation, because the composer's picker only writes per-scope draft and session state and never updates the global default. When no provider was executable the default was missing entirely and generation failed outright.
  - The composer's current selection is now sent with the request (selection on GitGenerateCommitMessageRequest) and preferred by the generator, falling back to the global default only when absent. The renderer reads the selection through a callback at click time rather than lifting draft state into props.
  - The dialog now shows the real failure reason instead of a single generic message, so a missing model, a failed request and non-Conventional output are distinguishable.
  - Added 5 regression tests covering the preference order, option preservation, fallback, model-unavailable and invalid-output paths.
  - _中文：_
    - 生成提交消息改用当前会话选中的模型，并显示真实失败原因

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.15.7...v3.16.0

## v3.15.7 — 2026-10-20

## 中文

版本 **v3.15.7**（2026-10-20）

### 问题修复

- 对话区最小宽度从 35% 降到 25%
  - _EN:_
    - With the side pane open the horizontal group is [conversation, browser]; the conversation column's 35% floor stopped it from narrowing on smaller windows and squeezed the browser/code pane. Lowered to 25%. With the side pane closed there is only one panel, so the floor does not apply.
- 重命名后「更多」菜单不收起
  - _EN:_
    - The rename menu item called preventDefault in onSelect. Radix only closes a DropdownMenuItem when the select event is not prevented, so the More menu stayed open after the rename dialog was dismissed. The Remove item has the same pattern, but it removes the whole row afterwards, which is why the defect never surfaced there.
- 移植上游同步提交里的三处修复
  - _EN:_
    - Ported three independent fixes from upstream 3c5b227; the side-pane-full-view feature from the same sync was not ported.
    - Bash output now goes to a private directory under os.tmpdir() when the adapter is given bashOutputTempDir, falling back to the previous storageRoot only for the documented set of preparation errors. This stops directory searches from reading the output file being written and writing results back into it.
    - Plugin describe no longer holds the storage lock for read-only paths; the lock is taken only when a missing manifest actually has to be written. Plugin describe/list/overview requests are handled immediately instead of queuing behind installs, so details and new tabs no longer hang behind a download.
    - A quota-class stop failure no longer freezes the workflow concurrency bucket for hours. Stop-set failures now only end the attempt; a bucket that was merely cooling down is no longer inherited by the resumed run.

### 其它变更

- 跳过守卫改按提交者判断，修复人工发布被静默跳过
  - _EN:_
    - The skip guard matched on the head commit message, which cannot tell a release commit produced by the pipeline apart from one a human pushed to main. Since this repo prepares the version and changelog on dev and merges to main, pushing `chore: release vX.Y.Z` straight to main had the release silently skipped. Only commits authored by github-actions[bot] are skipped now.

## English

Release **v3.15.7** (2026-10-20)

### Fixes

- With the side pane open the horizontal group is [conversation, browser]; the conversation column's 35% floor stopped it from narrowing on smaller windows and squeezed the browser/code pane. Lowered to 25%. With the side pane closed there is only one panel, so the floor does not apply.
  - _中文：_
    - 对话区最小宽度从 35% 降到 25%
- The rename menu item called preventDefault in onSelect. Radix only closes a DropdownMenuItem when the select event is not prevented, so the More menu stayed open after the rename dialog was dismissed. The Remove item has the same pattern, but it removes the whole row afterwards, which is why the defect never surfaced there.
  - _中文：_
    - 重命名后「更多」菜单不收起
- Ported three independent fixes from upstream 3c5b227; the side-pane-full-view feature from the same sync was not ported.
  - Bash output now goes to a private directory under os.tmpdir() when the adapter is given bashOutputTempDir, falling back to the previous storageRoot only for the documented set of preparation errors. This stops directory searches from reading the output file being written and writing results back into it.
  - Plugin describe no longer holds the storage lock for read-only paths; the lock is taken only when a missing manifest actually has to be written. Plugin describe/list/overview requests are handled immediately instead of queuing behind installs, so details and new tabs no longer hang behind a download.
  - A quota-class stop failure no longer freezes the workflow concurrency bucket for hours. Stop-set failures now only end the attempt; a bucket that was merely cooling down is no longer inherited by the resumed run.
  - _中文：_
    - 移植上游同步提交里的三处修复

### Other Changes

- The skip guard matched on the head commit message, which cannot tell a release commit produced by the pipeline apart from one a human pushed to main. Since this repo prepares the version and changelog on dev and merges to main, pushing `chore: release vX.Y.Z` straight to main had the release silently skipped. Only commits authored by github-actions[bot] are skipped now.
  - _中文：_
    - 跳过守卫改按提交者判断，修复人工发布被静默跳过

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.15.6...v3.15.7

## v3.15.6 — 2026-09-28

## 中文

版本 **v3.15.6**（2026-09-28）

### 新功能

- 侧边栏项目支持重命名内部备注名
  - _EN:_
    - The left sidebar project row gains a Rename entry in its More menu. It sets an
    - Stored as AppSettings.workspaceDisplayNames, a Record keyed by workspaceKey
    - Clearing the field, or setting it equal to the folder name, deletes the entry
    - The sidebar row shows the label with the real folder name as a muted second line
    - The settings snapshot is shared across windows and has listeners, so renaming in
    - Enter does not confirm while an IME composition is active, matching the existing

### 问题修复

- 补上 electron-updater 深路径导入的 .js 扩展名
  - _EN:_
    - The 3.15.6 installer crashed on startup: the deep import of GitHubProvider was
    - Development hid it via tsx, and both typecheck and lint passed; only an actual
    - Verification now builds with tsup and inspects the output: the main bundle emits
    - Added a guard test scanning the main/host/scheduler ESM entry sources: deep subpath
- 编辑态也能选模型目录，新增时默认展开能力项
  - _EN:_
    - In add mode the vision/video/PDF, structured output, native web search and reasoning level controls all sit inside a collapsed "advanced" section, while the "no capability info" notice was placed in the basic area and names the input modalities, so the notice pointed at a field the user could not see. The advanced section now defaults to expanded when adding a model; editing an existing model still keeps it collapsed.
    - The provider model catalog is now available while editing, not only when adding. Built-in models keep the field read-only and get no catalog.
    - Picking the current model from the catalog no longer short-circuits resolution, so the endpoint-declared capabilities actually apply instead of appearing to do nothing. Whether this is a rename is still decided by the card layer from the original model id.
    - The "no capability info" notice no longer appears during the 1.2s debounce window, where models that do have a curated catalog rule were briefly misreported as having no data.
- 差分更新改用修正后的 provider，避免每次都整包下载
  - _EN:_
    - Updates always downloaded the full installer. The build config was fine — the problem is how electron-updater derives the old blockmap URL: it substitutes the old version into the path but keeps the new release tag as the base, so the request goes to `.../download/v<new>/<old filename>.blockmap`, which 404s. The differential installer then catches the error and falls back to a full download on every update.
    - Verified against the live release: the 3.15.5 blockmap returns 200, the same 3.15.4 filename requested under the 3.15.5 tag returns 404, and the 3.15.4 blockmap under the 3.15.4 tag returns 200.
    - Switched to a custom provider that also rewrites the tag segment, so both the tag and the filename point at the old release. When the tag does not contain the new version (a fixed tag such as `stable`), it returns null and keeps upstream behaviour rather than guessing an address.
    - Corrected three stale notes that claimed differential downloads were unaffected and that the update source is the `/api/v1/releases/electron/manifest` endpoint, which no longer exists in the code.

### 维护

- 过滤发布准备提交，补齐 3.15.6 更新日志
  - _EN:_
    - The `chore: release vX.Y.Z` commit is release bookkeeping, not a product change.

### 其它变更

- 跳过守卫改按提交者判断，修复人工发布被静默跳过
  - _EN:_
    - The skip guard matched on whether the head commit message contains

## English

Release **v3.15.6** (2026-09-28)

### Features

- The left sidebar project row gains a Rename entry in its More menu. It sets an
  - Stored as AppSettings.workspaceDisplayNames, a Record keyed by workspaceKey
  - Clearing the field, or setting it equal to the folder name, deletes the entry
  - The sidebar row shows the label with the real folder name as a muted second line
  - The settings snapshot is shared across windows and has listeners, so renaming in
  - Enter does not confirm while an IME composition is active, matching the existing
  - _中文：_
    - 侧边栏项目支持重命名内部备注名

### Fixes

- The 3.15.6 installer crashed on startup: the deep import of GitHubProvider was
  - Development hid it via tsx, and both typecheck and lint passed; only an actual
  - Verification now builds with tsup and inspects the output: the main bundle emits
  - Added a guard test scanning the main/host/scheduler ESM entry sources: deep subpath
  - _中文：_
    - 补上 electron-updater 深路径导入的 .js 扩展名
- In add mode the vision/video/PDF, structured output, native web search and reasoning level controls all sit inside a collapsed "advanced" section, while the "no capability info" notice was placed in the basic area and names the input modalities, so the notice pointed at a field the user could not see. The advanced section now defaults to expanded when adding a model; editing an existing model still keeps it collapsed.
  - The provider model catalog is now available while editing, not only when adding. Built-in models keep the field read-only and get no catalog.
  - Picking the current model from the catalog no longer short-circuits resolution, so the endpoint-declared capabilities actually apply instead of appearing to do nothing. Whether this is a rename is still decided by the card layer from the original model id.
  - The "no capability info" notice no longer appears during the 1.2s debounce window, where models that do have a curated catalog rule were briefly misreported as having no data.
  - _中文：_
    - 编辑态也能选模型目录，新增时默认展开能力项
- Updates always downloaded the full installer. The build config was fine — the problem is how electron-updater derives the old blockmap URL: it substitutes the old version into the path but keeps the new release tag as the base, so the request goes to `.../download/v<new>/<old filename>.blockmap`, which 404s. The differential installer then catches the error and falls back to a full download on every update.
  - Verified against the live release: the 3.15.5 blockmap returns 200, the same 3.15.4 filename requested under the 3.15.5 tag returns 404, and the 3.15.4 blockmap under the 3.15.4 tag returns 200.
  - Switched to a custom provider that also rewrites the tag segment, so both the tag and the filename point at the old release. When the tag does not contain the new version (a fixed tag such as `stable`), it returns null and keeps upstream behaviour rather than guessing an address.
  - Corrected three stale notes that claimed differential downloads were unaffected and that the update source is the `/api/v1/releases/electron/manifest` endpoint, which no longer exists in the code.
  - _中文：_
    - 差分更新改用修正后的 provider，避免每次都整包下载

### Maintenance

- The `chore: release vX.Y.Z` commit is release bookkeeping, not a product change.
  - _中文：_
    - 过滤发布准备提交，补齐 3.15.6 更新日志

### Other Changes

- The skip guard matched on whether the head commit message contains
  - _中文：_
    - 跳过守卫改按提交者判断，修复人工发布被静默跳过

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.15.5...v3.15.6

## v3.15.5 — 2026-09-27

## 中文

版本 **v3.15.5**（2026-09-27）

### 问题修复

- 添加模型时按端点声明回填能力，缺失项提示并写入兜底
  - _EN:_
    - Model capabilities are now back-filled from the capability fields the provider declares in its own /models response, instead of always using the built-in catalog's catch-all guess.
    - The catalog only covered about 80 model families, so gpt-4o, gpt-5, claude-sonnet-4-5 and gemini-2.5-pro silently fell back to those guesses, which decide request truncation and whether image attachments can be sent.
    - Fields the endpoint does not declare are no longer inferred from the model name. When neither the endpoint nor a model-specific catalog rule provides a value, the dialog now names which fields (context window, max output tokens, input modalities) are defaults and writes those fallbacks into the model config, so the UI and the runtime agree.
    - Precedence is endpoint declaration, then a model-specific catalog rule, then the generic fallback. Models the catalog does cover keep following their curated values and are not pinned.
    - Context window and max output tokens are now pre-filled as real values with a restore button, instead of showing the recommendation as grey placeholder text.

### 维护

- release v3.15.5

## English

Release **v3.15.5** (2026-09-27)

### Fixes

- Model capabilities are now back-filled from the capability fields the provider declares in its own /models response, instead of always using the built-in catalog's catch-all guess.
  - The catalog only covered about 80 model families, so gpt-4o, gpt-5, claude-sonnet-4-5 and gemini-2.5-pro silently fell back to those guesses, which decide request truncation and whether image attachments can be sent.
  - Fields the endpoint does not declare are no longer inferred from the model name. When neither the endpoint nor a model-specific catalog rule provides a value, the dialog now names which fields (context window, max output tokens, input modalities) are defaults and writes those fallbacks into the model config, so the UI and the runtime agree.
  - Precedence is endpoint declaration, then a model-specific catalog rule, then the generic fallback. Models the catalog does cover keep following their curated values and are not pinned.
  - Context window and max output tokens are now pre-filled as real values with a restore button, instead of showing the recommendation as grey placeholder text.
  - _中文：_
    - 添加模型时按端点声明回填能力，缺失项提示并写入兜底

### Maintenance

- release v3.15.5

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.15.4...v3.15.5

## v3.15.4 — 2026-09-24

## 中文

版本 **v3.15.4**（2026-09-24）

### 问题修复

- 检查更新失败只给一句失败提示，不再回显底层 HTTP/网络原文、也不再打开错误界面；发现新版本时自动弹出应用内更新弹窗，点击即下载增量包，下载完成后重启安装；存在待处理更新时，帮助图标、帮助菜单更新项与顶栏更新入口都显示红点。
  - 手动检查的提示收敛到根平台副作用这一处所有者，替换掉原来直接把 electron-updater 原始错误吐出来的 switch。
  - 发布版本号以 package.json 与最近 tag 中较高者为基数递增，仓库版本落后于已发布 tag 时不再算出已存在的 tag。
  - _EN:_
    - A failed update check now shows a short failure notice instead of the raw HTTP/network error, and no error screen is opened. Discovering a new version opens an in-app dialog that downloads the differential package on click and then restarts to install. The help icon, the help-menu update entry and the top-bar update entry all carry a red dot while an update is pending.
    - The manual-check notice now has a single owner (the root platform effects), replacing the duplicated switch that rendered the raw electron-updater message.
    - Release version resolution is based on the higher of package.json and the latest tag, so a repo version lagging behind an already published tag no longer produces an existing tag again.

### 其它变更

- gh release view 没有 isLatest 字段，导致发布摘要那一步在「转正式 + 标 latest 已成功」之后把作业判失败。改用实际存在的字段。
  - _EN:_
    - gh release view has no isLatest field, so the summary command aborted the job after the release had already been un-drafted and marked latest. Use only existing fields.

## English

Release **v3.15.4** (2026-09-24)

### Fixes

- A failed update check now shows a short failure notice instead of the raw HTTP/network error, and no error screen is opened. Discovering a new version opens an in-app dialog that downloads the differential package on click and then restarts to install. The help icon, the help-menu update entry and the top-bar update entry all carry a red dot while an update is pending.
  - The manual-check notice now has a single owner (the root platform effects), replacing the duplicated switch that rendered the raw electron-updater message.
  - Release version resolution is based on the higher of package.json and the latest tag, so a repo version lagging behind an already published tag no longer produces an existing tag again.
  - _中文：_
    - 检查更新失败只给一句失败提示，不再回显底层 HTTP/网络原文、也不再打开错误界面；发现新版本时自动弹出应用内更新弹窗，点击即下载增量包，下载完成后重启安装；存在待处理更新时，帮助图标、帮助菜单更新项与顶栏更新入口都显示红点。
    - 手动检查的提示收敛到根平台副作用这一处所有者，替换掉原来直接把 electron-updater 原始错误吐出来的 switch。
    - 发布版本号以 package.json 与最近 tag 中较高者为基数递增，仓库版本落后于已发布 tag 时不再算出已存在的 tag。

### Other Changes

- gh release view has no isLatest field, so the summary command aborted the job after the release had already been un-drafted and marked latest. Use only existing fields.
  - _中文：_
    - gh release view 没有 isLatest 字段，导致发布摘要那一步在「转正式 + 标 latest 已成功」之后把作业判失败。改用实际存在的字段。

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.15.3...v3.15.4

## v3.15.3 — 2026-09-24

## 中文

版本 **v3.15.3**（2026-09-24）

### 其它变更

- finalize 作业没有 checkout，gh 无法推断仓库而秒失败。现在显式传仓库，并把「转正式」与「标记 latest」拆成两步（草稿状态下设 latest 会被拒绝），同时把发布后的 Release 状态写进作业摘要。
  - _EN:_
    - The finalize job has no checkout, so gh could not infer the repository and failed immediately. Pass the repository explicitly, split "un-draft" and "mark latest" into two calls (setting latest while still a draft is rejected), and print the resulting release state into the job summary.

## English

Release **v3.15.3** (2026-09-24)

### Other Changes

- The finalize job has no checkout, so gh could not infer the repository and failed immediately. Pass the repository explicitly, split "un-draft" and "mark latest" into two calls (setting latest while still a draft is rejected), and print the resulting release state into the job summary.
  - _中文：_
    - finalize 作业没有 checkout，gh 无法推断仓库而秒失败。现在显式传仓库，并把「转正式」与「标记 latest」拆成两步（草稿状态下设 latest 会被拒绝），同时把发布后的 Release 状态写进作业摘要。

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.15.2...v3.15.3

## v3.15.2 — 2026-09-24

## 中文

版本 **v3.15.2**（2026-09-24）

### 问题修复

- 给 electron-builder 传 --publish never。其默认策略是 onTagOrDraft，CI 里已存在同名草稿 Release 时它会在打包阶段自行上传并要求 GH_TOKEN，缺 token 直接导致两个平台构建失败。发布资产由工作流用 gh 上传；签名改为「证书与身份都配置齐全才启用」，并在各构建作业摘要里记录签名配置状态。
  - _EN:_
    - Pass --publish never to electron-builder. Its default policy is onTagOrDraft, so in CI an existing draft release for the same version made it try to upload during packaging and fail on a missing GH_TOKEN — which broke both platform builds. Release assets are uploaded by the workflow via gh; signing is now enabled only when a certificate is also configured, and each build job records the signing configuration state in its summary.

## English

Release **v3.15.2** (2026-09-24)

### Fixes

- Pass --publish never to electron-builder. Its default policy is onTagOrDraft, so in CI an existing draft release for the same version made it try to upload during packaging and fail on a missing GH_TOKEN — which broke both platform builds. Release assets are uploaded by the workflow via gh; signing is now enabled only when a certificate is also configured, and each build job records the signing configuration state in its summary.
  - _中文：_
    - 给 electron-builder 传 --publish never。其默认策略是 onTagOrDraft，CI 里已存在同名草稿 Release 时它会在打包阶段自行上传并要求 GH_TOKEN，缺 token 直接导致两个平台构建失败。发布资产由工作流用 gh 上传；签名改为「证书与身份都配置齐全才启用」，并在各构建作业摘要里记录签名配置状态。

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.15.1...v3.15.2

## v3.15.1 — 2026-09-24

## 中文

版本 **v3.15.1**（2026-09-24）

### 问题修复

- 恢复被发布提交写坏的 version 行（原内容为 $13.15.1$3，导致所有平台构建在装依赖阶段失败）。
  - _EN:_
    - Restore the version field that the release commit mangled into "$13.15.1$3".
- 版本号写回改为按下标拼接。String.replace 的首参是字符串时不会展开 $1/$3，之前把 package.json 写成了 "$13.15.1$3"，导致所有平台在装依赖时直接失败；写回前现在会先校验 JSON 合法性。
  - _EN:_
    - Rewrite the version field by slicing on match indices instead of String.replace with a string pattern — that form does not expand $1/$3, which wrote "$13.15.1$3" into package.json and broke every platform build at dependency install. The rewritten file is now JSON-validated before being written.
- 产物名不再带空格。electron-builder 会把 latest*.yml 里的下载 url 规范成连字符形式，之前「Yoyo Code-*.exe」与清单对不上，客户端更新会 404。现在文件名、更新清单与 Release 资产三者一致。
  - _EN:_
    - Build artifact names no longer contain spaces. electron-builder writes the download url in latest*.yml with spaces normalized to hyphens, so the previous "Yoyo Code-*.exe" files never matched the manifest and the in-app updater would 404. File name, update manifest and release asset now agree.
- 从 github publish 配置里移除 useMultipleRangeRequest——该字段只对 generic provider 合法，写在 github 下会让 electron-builder 配置校验失败并中断两个平台的打包。差分下载不受影响：electron-updater 的 GitHubProvider 内部已固定 isUseMultipleRangeRequest=false。
  - _EN:_
    - Drop useMultipleRangeRequest from the github publish config — that field is only valid for the generic provider and made electron-builder reject the config, which broke both platform builds. Differential download is unaffected because electron-updater's GitHubProvider already pins isUseMultipleRangeRequest=false.
- 版本改写改为幂等（分支上已准备好的版本号即为发布版本），草稿 Release 创建也改为幂等，失败重跑可继续。
  - _EN:_
    - Make the version rewrite idempotent (a prepared version on the branch is already the release version) and make draft-release creation idempotent so a re-run after a failure can continue.

### 维护

- release v3.15.1

## English

Release **v3.15.1** (2026-09-24)

### Fixes

- Restore the version field that the release commit mangled into "$13.15.1$3".
  - _中文：_
    - 恢复被发布提交写坏的 version 行（原内容为 $13.15.1$3，导致所有平台构建在装依赖阶段失败）。
- Rewrite the version field by slicing on match indices instead of String.replace with a string pattern — that form does not expand $1/$3, which wrote "$13.15.1$3" into package.json and broke every platform build at dependency install. The rewritten file is now JSON-validated before being written.
  - _中文：_
    - 版本号写回改为按下标拼接。String.replace 的首参是字符串时不会展开 $1/$3，之前把 package.json 写成了 "$13.15.1$3"，导致所有平台在装依赖时直接失败；写回前现在会先校验 JSON 合法性。
- Build artifact names no longer contain spaces. electron-builder writes the download url in latest*.yml with spaces normalized to hyphens, so the previous "Yoyo Code-*.exe" files never matched the manifest and the in-app updater would 404. File name, update manifest and release asset now agree.
  - _中文：_
    - 产物名不再带空格。electron-builder 会把 latest*.yml 里的下载 url 规范成连字符形式，之前「Yoyo Code-*.exe」与清单对不上，客户端更新会 404。现在文件名、更新清单与 Release 资产三者一致。
- Drop useMultipleRangeRequest from the github publish config — that field is only valid for the generic provider and made electron-builder reject the config, which broke both platform builds. Differential download is unaffected because electron-updater's GitHubProvider already pins isUseMultipleRangeRequest=false.
  - _中文：_
    - 从 github publish 配置里移除 useMultipleRangeRequest——该字段只对 generic provider 合法，写在 github 下会让 electron-builder 配置校验失败并中断两个平台的打包。差分下载不受影响：electron-updater 的 GitHubProvider 内部已固定 isUseMultipleRangeRequest=false。
- Make the version rewrite idempotent (a prepared version on the branch is already the release version) and make draft-release creation idempotent so a re-run after a failure can continue.
  - _中文：_
    - 版本改写改为幂等（分支上已准备好的版本号即为发布版本），草稿 Release 创建也改为幂等，失败重跑可继续。

### Maintenance

- release v3.15.1

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.15.0...v3.15.1

## v3.15.0 — 2026-09-24

## 中文

版本 **v3.15.0**（2026-09-24）

### 新功能

- 更新检查与下载改为读取 GitHub Release（保留 blockmap 差分下载）；「关于」补充作者 Yoyo 与「基于 ZCode 二次开发」说明。
  - _EN:_
    - Update checks and downloads now read the project's GitHub Releases (blockmap-based differential download kept); the About window credits author Yoyo and states this is a secondary development based on ZCode.

### 问题修复

- 版本改写改为幂等（分支上已准备好的版本号即为发布版本），草稿 Release 创建也改为幂等，失败重跑可继续。
  - _EN:_
    - Make the version rewrite idempotent (a prepared version on the branch is already the release version) and make draft-release creation idempotent so a re-run after a failure can continue.
- 依赖 node 内置模块的共享模块不再进 barrel（否则 preload 加载失败、界面卡在启动遮罩）；模型设置页默认选中第一个已配置的供应商。
  - _EN:_
    - Keep node-dependent shared modules out of the barrel export (it broke the sandboxed preload and the renderer) and always default the model settings page to the first configured provider.

### 维护

- 移除 lint 报出的未使用参数。
  - _EN:_
    - Drop the unused parameter flagged by lint.
- 推进版本号并写入本次发布的双语更新日志。
  - _EN:_
    - Bump the version and record the bilingual changelog for this release.
- 在 package.json 里标注作者 Yoyo。
  - _EN:_
    - Record the fork author in package metadata.
- 分支上已推进的版本号直接作为发布版本（不再多跳一版），同版本的 CHANGELOG 旧条目会被覆盖。
  - _EN:_
    - Release the version already bumped on the branch instead of jumping another one, and replace the existing CHANGELOG entry for the same version.

### 其它变更

- 版本号与日志已在分支上准备好时跳过 release 提交，tag 只在缺失时创建，避免流水线因「无内容可提交」中断。
  - _EN:_
    - Skip the release commit when the version and changelog are already prepared on the branch, and create the tag only when missing, so the pipeline cannot fail on "nothing to commit".
- 更新 流水线自动发布的功能

## English

Release **v3.15.0** (2026-09-24)

### Features

- Update checks and downloads now read the project's GitHub Releases (blockmap-based differential download kept); the About window credits author Yoyo and states this is a secondary development based on ZCode.
  - _中文：_
    - 更新检查与下载改为读取 GitHub Release（保留 blockmap 差分下载）；「关于」补充作者 Yoyo 与「基于 ZCode 二次开发」说明。

### Fixes

- Make the version rewrite idempotent (a prepared version on the branch is already the release version) and make draft-release creation idempotent so a re-run after a failure can continue.
  - _中文：_
    - 版本改写改为幂等（分支上已准备好的版本号即为发布版本），草稿 Release 创建也改为幂等，失败重跑可继续。
- Keep node-dependent shared modules out of the barrel export (it broke the sandboxed preload and the renderer) and always default the model settings page to the first configured provider.
  - _中文：_
    - 依赖 node 内置模块的共享模块不再进 barrel（否则 preload 加载失败、界面卡在启动遮罩）；模型设置页默认选中第一个已配置的供应商。

### Maintenance

- Drop the unused parameter flagged by lint.
  - _中文：_
    - 移除 lint 报出的未使用参数。
- Bump the version and record the bilingual changelog for this release.
  - _中文：_
    - 推进版本号并写入本次发布的双语更新日志。
- Record the fork author in package metadata.
  - _中文：_
    - 在 package.json 里标注作者 Yoyo。
- Release the version already bumped on the branch instead of jumping another one, and replace the existing CHANGELOG entry for the same version.
  - _中文：_
    - 分支上已推进的版本号直接作为发布版本（不再多跳一版），同版本的 CHANGELOG 旧条目会被覆盖。

### Other Changes

- Skip the release commit when the version and changelog are already prepared on the branch, and create the tag only when missing, so the pipeline cannot fail on "nothing to commit".
  - _中文：_
    - 版本号与日志已在分支上准备好时跳过 release 提交，tag 只在缺失时创建，避免流水线因「无内容可提交」中断。
- 更新 流水线自动发布的功能

---

1 条提交只写了单一语言，因此只显示原文。在提交信息正文里加 `EN:` / `ZH:` 行即可同时生成两种语言。

1 commit(s) were single-language and are shown as-written. Add `EN:` / `ZH:` lines to the commit body to render both languages.

---

提交对照 / Full diff: https://github.com/ImYoyoData/Yoyo-code/compare/v3.14.0...v3.15.0

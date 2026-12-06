# 上游 4.0 移植说明（第 1–9 批：合并面板、状态胶囊、工具卡与会话展示）

本文记录从上游 ZCode 4.0 分三批移植的功能，包括来源、具体改动、涉及文件与当前进度。

## 一、来源

| 项目        | 内容                                                                                                  |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| 仓库地址    | <https://github.com/zai-org/ZCode>                                                                    |
| 参考 commit | [`a4b4445`](https://github.com/zai-org/ZCode/commit/a4b4445141eb7d3b3e99eada9292775383bfc44e)         |
| commit 说明 | `chore: sync ZCode source v4.0.0`（即 `v4.0.0` tag）                                                  |
| 本仓库基类  | `578d59a0`（`v3.22.2`）                                                                               |
| 本仓库改动  | `67cefce1`、`526b4710`、`cf51d252`、`9aa41b72`（分支 `feat/composer-thought-slider-status-capsules`） |

### 关于两边的关系

本仓库与上游在 `872ad960`（上游 `v3.14.0`，「feat: open source」）处分叉，之后各自演进：

- 上游：`v3.14.0` → `v3.15.1` → `v3.17.x` → `v3.18.x` → `v4.0.0`
- 本仓库：`v3.14.0` → `v3.22.2`

因此**不能直接 merge**，只能按功能域逐块移植。

### 范围约定

按需求明确排除：

- 语音相关能力
- 云服务账号相关能力（账号套餐、个人/团队 coding plan 分组、云端订阅入口等）

除上述两项外，上游其余新功能与 bug 修复都属于待移植范围。

## 二、功能总览

已完成四批：

| 批次     | commit     | 内容                                         |
| -------- | ---------- | -------------------------------------------- |
| 第 1 批  | `67cefce1` | 思考档位滑块、状态胶囊（目标/计划/Git/活跃） |
| 第 2 批  | `cf51d252` | 合并面板补齐供应商两级导航、触发器展开过渡   |
| 第 3 批  | `9aa41b72` | 活跃胶囊纳入子代理运行项                     |
| 第 4 批  | `a03c3b02` | 子代理停止（复用 cancelBackgroundWork）      |
| 第 5 批  | `e29e894b` | 工具卡进度条与展示能力装配                   |
| 第 6 批  | `e8a06745` | 工具卡 web-fetch 渲染器与命令展开入口        |
| 第 7 批  | `0d9c3c0c` | 会话工具（List/Read/Send/Wait）只读展示模块  |
| 第 8 批  | `ea91a6d3` | 上游原版快捷键键帽                           |
| 第 9 批  | `0c94c9e6` | fix：签名修复后不再每轮重发 reasoning        |
| 第 10 批 | `4cea9dc8` | fix：OpenAI 加密推理剔除与拒绝修复           |
| 第 11 批 | `7e434453` | fix：display 装饰载荷不再拖垮整帧            |
| 第 12 批 | `f09d1378` | fix：识别 Claude 风格 AskUserQuestion 结果   |
| 第 13 批 | `d11d6915` | 新增 `session-control` 契约包（103 项测试）  |
| 第 14 批 | `7cfe367c` | 新增 `sqlite-migrations` 迁移基础设施        |
| 第 15 批 | `33b689ce` | assistant 内容块顺序（blockIndex）规则       |
| 第 16 批 | `37b691d7` | 图片预览编辑器 + 文件应用菜单模块            |
| 第 17 批 | `da3726a7` | 图片预览接入编辑器                           |

另有若干同批完成的基础设施改动（Git 数据 context、i18n 词条、`ModelSelectGroup.logo`）。

## 三、思考难度滑块

### 3.1 功能行为

- 模型选择与思考档位合并为一个入口，不再分两个控件
- 打开面板后展示：
  - `模型` 分区标题
  - 模型搜索框（按显示名做不区分大小写的子串匹配，含清除按钮与空态）
  - 模型列表（listbox/option 语义，方向键导航、Enter/空格确认）
  - `思考强度` 分区标题 + 当前档位名 + 快捷键键帽
  - 离散档位滑杆
- 滑杆交互：
  - 胶囊轨道 + 每档一个圆点 + 白色圆形滑块
  - 低于最高档时轨道为 success 绿色
  - 达到最高档时显示右蓝左绿的渐变（`oklch shorter hue` 插值，经过青色，不含紫色）
  - GLM Highspeed 模型改用蓝→紫渐变，并显示更密集的流动气泡
  - 最高档附带气泡流动动画
  - 调档与拖拽使用 120ms ease-out，渐变进出 200ms
  - `prefers-reduced-motion` 下取消过渡并隐藏气泡
- 关闭思考的档位（`off`/`none`/`no_think` 等别名）不计入进度，选中时滑杆不填充
- 只有单档位时不渲染滑杆，只显示档位名（避免误导用户以为可调）

### 3.2 涉及文件

| 文件                                                             | 类型 | 说明                                                                                                  |
| ---------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------- |
| `packages/ui/src/chat-input-toolbar/ComposerModelMenu.tsx`       | 新增 | 合并面板主体：模型搜索、模型列表渲染出口、档位标题与滑杆                                              |
| `packages/ui/src/chat-input-toolbar/composer-thought-slider.css` | 新增 | 滑杆全部样式：轨道、圆点、滑块、渐变、气泡动画、原生 range 复位                                       |
| `packages/ui/src/chat-input-toolbar/ComposerEffortHeading.tsx`   | 新增 | `思考强度` 标题行：标签 + 当前档位 + 快捷键键帽                                                       |
| `packages/ui/src/chat-input-toolbar/composerThoughtDisplay.ts`   | 新增 | 纯函数：档位展示进度、关闭档位判定、GLM Highspeed 名称判定                                            |
| `packages/ui/test/composerThoughtSlider.test.ts`                 | 新增 | 5 项单测：进度计算、关闭别名、标签回退、无关闭档位、Highspeed 判定                                    |
| `packages/ui/src/ModelConfigSelect.tsx`                          | 修改 | 新增 `composerOptions` 入口；合并模式改用 Popover + RovingFocus listbox；旧 Dropdown 两级菜单保持原样 |
| `packages/ui/src/v4/composer/V4ComposerToolbar.tsx`              | 修改 | 构造 `composerOptions` 并传入；有合并入口时不再渲染独立 `ThoughtLevelCycleControl`                    |
| `packages/ui/src/i18n/locales/zh-CN.ts` / `en-US.ts`             | 修改 | 新增 `chat.toolbar.combined.*`、`chat.toolbar.model.clearSearch`                                      |

### 3.3 关键实现点

**为什么合并模式改用 Popover 而不是 DropdownMenu**

搜索框和滑杆是独立表单控件。DropdownMenu 的悬停焦点管理与 typeahead 会打断输入、劫持方向键，因此合并入口切换为 `Popover`，模型项改用 `role="listbox"`/`role="option"` + `RovingFocusGroup`。非合并入口继续用 DropdownMenu，两种形态共存。

**进度计算为什么单独抽文件**

滑杆进度与 Highspeed 判定是纯逻辑，抽到 `composerThoughtDisplay.ts` 后不依赖 i18n、状态或组件，因此可以被 `node:test` 直接导入验证。组件层只消费结果，展示口径不会因宿主不同而分叉。

**关闭档位不占一格**

`off` 等别名在目录中占一个位置，但不应让滑杆出现一截填充。`getComposerThoughtDisplay` 先在「开启思考」的档位子集里算位置，关闭档位直接返回 0。

## 四、发送后状态胶囊

### 4.1 功能行为

发送聊天（进入非草稿会话）后，输入框上方出现一行状态胶囊：

- **目标胶囊**：运行中的目标与耗时；可暂停/继续；已完成显示勾选
- **计划胶囊**：`处理中`/`已完成`/`待处理` + `已完成数/总数`；展开看逐项状态
- **改动文件胶囊**：`N 个文件变更` + `+新增 −删除`；展开列出**具体文件路径与各自 +/- 行数**，底部有「查看全部变更」、分支切换与 Git 操作菜单
- **活跃胶囊**：正在执行的后台条目数量与图标；展开列出每个条目的标题、**实时耗时**，可打开或取消

### 4.2 宽度自适应

状态行按可用宽度自动收纳：

- 先按**完整文案**量出每个胶囊所需宽度（用 `Range.getBoundingClientRect` 量文本，加上图标、次要信息、内边距与边框）
- 装不下时只折叠 `todo`/`git`/`activity` 三类，折叠后保留图标与数字
- 判定始终用「完整宽度」，不用折叠后的宽度反推，避免显隐反复跳动
- 同时挂 `ResizeObserver` 与 `MutationObserver`，容器或内容变化都会重新测量

### 4.3 涉及文件

| 文件                                                 | 类型 | 说明                                                                                                         |
| ---------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| `packages/ui/src/v4/ComposerStatusBar.tsx`           | 新增 | `ComposerStatusRow`（收纳 + 共享展开身份）、`StatusCapsule`（单个胶囊）、`ComposerStatusBar`（四类胶囊组装） |
| `packages/ui/src/hooks/useGitRepository.ts`          | 修改 | 新增 `GitStatusRepositoryContext`，供胶囊读取已订阅的仓库明细                                                |
| `packages/ui/src/app-shell/WorkspaceShellLayout.tsx` | 修改 | 在 V4 聊天区外层提供 `GitStatusRepositoryContext`，复用 App 已订阅的 `gitState`                              |
| `packages/ui/src/v4/SessionPane.tsx`                 | 修改 | 在 composer 上方挂载胶囊行；仅非草稿会话显示                                                                 |
| `packages/ui/src/i18n/locales/zh-CN.ts` / `en-US.ts` | 修改 | 新增 `chat.capsule.*`、`chat.statusPanel.viewAllChanges`、`chat.statusPanel.cancel`                          |

### 4.4 关键实现点

**为什么新增 Git context 而不是复制数据**

胶囊需要改动文件明细，但 `SessionPane` 只拿到 `gitSummary` 与计数。直接再调一次 Git 会启动第二个 reader、产生两套状态。因此新增只读 context，把 App 层已有的 `useGitRepository` 结果传下去。context 只暴露 `workspacePath` + `state`，写操作仍走宿主回调，保持单一写入路径。

**为什么复用 `buildConversationStatusPanelModel`**

本地已有卡片式状态面板，其模型层已经把 `backgroundWorks`/`workflowRuns` 联接成 `runningBashWorks`/`runningWorkflowRuns`。胶囊复用同一模型，摘要与详情不会各算一遍，也不会因为一处改口径而两边不一致。

**为什么草稿态不显示**

与上游一致（`statusCapsules = !isDraft ? ... : null`）：草稿态还没有会话，没有"发送后"的运行态可展示。这也正是需求描述的「发送聊天过后才出现」。

## 五、第二批：供应商两级导航与触发器过渡

### 5.1 功能行为

- 合并面板顶部出现**供应商行**：图标 + 名称 + 接入标签（如「API」「团队」）+ 右侧子菜单箭头
- 桌面端：鼠标悬停即展开供应商子面板，点击或 `ArrowRight` 进入；离开标题、子面板与两者间隙后关闭
- 窄屏（<640px）：点击整行进入供应商列表，列表上方显示「返回」
- 悬停展开不抢搜索框焦点（打开时不自动聚焦子面板）
- 切换供应商后清空搜索词；目录晚到的供应商仍可浏览
- 触发器展开时内容上移淡出、换成「选择模型」，关闭时反向恢复；尊重 `prefers-reduced-motion`

### 5.2 涉及文件

| 文件                                                               | 类型 | 说明                                                                 |
| ------------------------------------------------------------------ | ---- | -------------------------------------------------------------------- |
| `packages/ui/src/chat-input-toolbar/ComposerProviderMenu.tsx`      | 新增 | 供应商行与子面板：悬停几何判定、偏移补偿、窄屏返回、RovingFocus 导航 |
| `packages/ui/src/chat-input-toolbar/ComposerTriggerTransition.tsx` | 新增 | 触发器展开态切换动画（motion/react）                                 |
| `packages/ui/src/chat-input-toolbar/ComposerModelMenu.tsx`         | 修改 | 接入供应商菜单；切换只做导航并复用唯一选模链路                       |
| `packages/ui/src/ModelConfigSelect.tsx`                            | 修改 | `ModelSelectGroup` 补 `logo`；展开时显示「选择模型」；接入触发器过渡 |
| `packages/ui/src/v4/composer/V4ComposerToolbar.tsx`                | 修改 | 补 `providerLabel` 文案                                              |

## 六、第三批：活跃胶囊纳入子代理

### 6.1 功能行为

- 活跃胶囊的计数与列表现在包含**正在运行的子代理**
- 子代理行显示标题、`blocked` 标记、实时耗时，可点击打开右侧子标签
- 与后台命令、工作流并列，三者共用同一展开面板

### 6.2 涉及文件

| 文件                                       | 类型 | 说明                                                             |
| ------------------------------------------ | ---- | ---------------------------------------------------------------- |
| `packages/ui/src/v4/ComposerStatusBar.tsx` | 修改 | 增加 `runningSubagents` 与 `onOpenSubagentSession`，渲染子代理行 |
| `packages/ui/src/v4/SessionPane.tsx`       | 修改 | 传入 `subagents.running` 与打开回调                              |

### 6.3 数据来源

复用 `buildConversationStatusPanelModel` 已有的联接：`backgroundWorks` 中 `kind === "subagent"` 的项按**唯一 `childSessionId`** 与 `snapshot.subagents.running` 匹配，得到可取消控制权。重复或缺失身份时宁可不显示控制，也不按标题/时间猜测。

## 七、验证记录

实际执行的验证：

| 检查     | 命令                                                            | 结果                                                                                    |
| -------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 类型检查 | `pnpm typecheck`                                                | 通过                                                                                    |
| Lint     | `pnpm lint`                                                     | 0 error；139 warning 均为改动前既有（已用 `git stash` 对比确认）                        |
| 架构检查 | `pnpm architecture:check -- --changed`                          | 0 违规                                                                                  |
| 新增单测 | `npx tsx --test packages/ui/test/composerThoughtSlider.test.ts` | 5 项全通过                                                                              |
| 运行时   | `pnpm --filter @zcode/web dev` + 浏览器                         | 合并面板渲染出「模型」标题、搜索框（占位符「搜索模型...」）、模型列表容器、管理模型入口 |

运行时未覆盖的部分（如实说明）：

- 当前环境没有可用模型，滑杆未进入可交互态（`data-disabled` 且档位为空属预期）
- 胶囊需要真实会话与实时运行项，草稿态按设计不渲染，未做完整的交互回归

## 八、当前进度与后续

上游 4.0 相对本仓库仍有大量未移植内容：

| 范围                                                       | 缺失源码文件数（不含测试/文档）                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `packages/ui`                                              | 761                                                                                                           |
| `apps/zcode-cli`                                           | 598                                                                                                           |
| `packages/services`                                        | 292                                                                                                           |
| `packages/desktop`                                         | 227                                                                                                           |
| `packages/shared`                                          | 191                                                                                                           |
| `packages/web`                                             | 54                                                                                                            |
| `packages/zcode-server-cli`                                | 7                                                                                                             |
| `packages/client`、`packages/server`、`packages/zcode-cua` | 各 3–7                                                                                                        |
| 本地不存在的包                                             | `session-control`、`stream-animate`、`design-runtime`、`e2e-report`、`plugin-api`、`share-ui`、`web-share` 等 |

### 已识别的整块未移植功能（需按功能域单独立项）

这些不是「少一个渲染器」级别的缺口，而是跨协议 + CLI + UI 三层的子系统。强行只搬 schema 会产生「有字段但永远为空」的假功能，因此没有做：

| 功能                                                   | 根依赖                                                                                                                         | 规模证据                                                        | 影响                                                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **工作流留白补全**（`FillWorkflowHole`）               | `workflowRunHoleSchema`（`WorkflowRunHole`）、`workflow-runs-holes/caps/entries/eviction/unlisted/tables/delta` 七个协议子模块 | 留白相关 CLI 文件 54 个；协议侧本地 1668 行 vs 上游 3777 行     | 第 6 批的 `workflow-fill-row`、`WorkflowRetuneRow`、`createWorkflowHoleInput`、`WorkflowPermissionHoles` 全部依赖它 |
| **assistant 内容块顺序**（`blockIndex`）               | `orderedAssistantItems` + contracts 层 `blockIndex` 字段                                                                       | `transform.ts` 本地 513 行 vs 上游 623 行                       | 上游用它保证 Anthropic「工具调用在文本之后」的排列，并让请求排列与归约判定共用同一顺序                              |
| **签名修复标记**（`signedReasoningReset`）             | `removeReasoningBeforeRepairMarker` + `AssistantMessageInfo.metadata` 落点                                                     | `reasoning-history-normalization.ts` 本地 295 行 vs 上游 475 行 | **真实 bug**：本地每次请求都会先 400 再本地修复重试，每轮多一次失败请求；上游修复后后续请求前缀与修复那次逐字节一致 |
| **OpenAI 加密推理拒绝**（`invalid_encrypted_content`） | `isOpenAiEncryptedReasoningRejection` + `normalizeOpenAiReasoningHistory`                                                      | 同上文件                                                        | **真实 bug**：换组织 API Key / 网关换上游账号 / 密文过期后，每个请求（含 compact）都重放同一段密文并失败            |
| **应用控制**（`services/app-control/`）                | 9 个文件（discovery/execution/observation/reverseRpc 等）                                                                      | 全新子系统                                                      | 桌面应用控制能力                                                                                                    |
| **Bots（飞书）**                                       | `services/bots/` 30+ 文件                                                                                                      | 全新子系统                                                      | 属排除范围（云服务账号）                                                                                            |
| **preinstalled-tools / document-tool-preinstall**      | 详见 `docs/issues/`                                                                                                            | 文档型工具链                                                    | 依赖预装二进制分发                                                                                                  |

### 明确排除（按需求）

- 语音能力
- 云服务账号、coding plan 套餐分组、云端订阅
- OTLP/ARMS 遥测看板（依赖云监控）
- 飞书 Bots

后续按功能域分批推进，先做 UI 与 CLI 主线，每批独立验证与提交。

## 九、已知取舍

1. **云套餐分组未移植**：上游合并面板带 `providerMenu`（个人/团队套餐分组与账号切换），属排除范围。供应商两级导航已按通用 `ModelSelectGroup` 实现（第 2 批），因此模型列表可跨供应商浏览；缺的只是套餐身份分组与账号切换。
2. **单文件审阅跳转未打通**：本地 `onOpenGitReview` 只接受 `sourceId`，不支持指定单个文件。胶囊列出文件路径，点击等同「查看全部变更」，未伪造只接受 sourceId 的接口签名。
3. **停止子代理改用现有命令实现**：上游 v4 在 `runningSubagentSummarySchema` 新增 `stopControl`（`taskId` + `executionId`），依赖一套新的「执行身份」体系。本仓库没有 `executionId`（事件契约与 core 都没有该字段），但核查代码后确认**不需要它**：
   - 子代理在 core 以 `taskKind: "subagent"` 注册进 `runtimeTaskRegistry`，映射为 `local_agent`
   - `stopBackgroundTask` 有专门的 `local_agent` 分支，调用 `subagentPort.stopTask(taskId)`
   - v4 的 `cancelBackgroundWork` 语义本就是 `workId ≡ taskId`
   - 模型层已给出 `controlWorkId`（= workId）与 `cancellable`

   因此直接用 `cancelBackgroundWork(workId)` 停止子代理，判定收敛到 `canShowStopControl`：必须有唯一控制身份、宿主有回调、`cancellable` 未显式为 `false`。不需要新协议、不新增命令，也不会因身份不唯一而停错任务。

### 与上游的差异（有意为之）

上游用 `stopControl.executionId` 区分「同一 agentId 被 SendMessage 恢复成新执行」后的旧执行。本仓库当前没有执行身份维度，停止判定只基于 `workId` 的唯一性。若将来引入多次恢复执行的场景，需要补 `executionId` 以区分新旧执行。

### 第 4 批：子代理停止

- 新增 `packages/ui/src/v4/stoppableWork.ts`：`canShowStopControl` 纯函数，作为停止入口的安全边界
- 新增 `packages/ui/test/stoppableWork.test.ts`：4 项单测覆盖四种显示条件
- `ComposerStatusBar` 的 bash / workflow / subagent 三类停止按钮统一走该判定

### 第 5 批：工具卡进度条与展示能力装配

- **协议**：`toolProgressSchema` 的 `bytes` 改为可选，新增 `fraction` / `total` / `message`。该 schema 长在 liveness 关键信封里，字段必填会让整帧被拒，因此全部可选、纯增量。
- 新增 `ToolCallProgressIndicator`：摘要行细进度条，有 `fraction` 走确定进度、缺席走不确定扫光
- 新增 `presentationCapabilities`：宿主能力 context（媒体预览、应用图标、子代理配色、供应商名等），缺省为空对象
- 新增 `useToolPresentationHostCapabilities`：装配层把 services/platform/子代理模型名收敛成能力对象
- 新增 `ToolPresentation`：不依赖宿主的工具卡装配，供公开/只读页面复用
- `fileSummaryTypes` 增加 `nestedToolRenderer`：宿主传自己，共享页传 `ToolPresentation`
- `mcp` 渲染器在 `in_progress` 时展示进度条
- 新增 5 项单测：进度读取的新/旧口径、缺字段、非法形状降级为 `null`

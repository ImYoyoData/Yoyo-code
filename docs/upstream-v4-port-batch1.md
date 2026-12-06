# 上游 4.0 移植说明（第一批：思考档位滑块 + 状态胶囊）

本文记录第一批从上游 ZCode 4.0 移植的功能，包括来源、具体改动、涉及文件与当前进度。

## 一、来源

| 项目           | 内容                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------- |
| 仓库地址       | <https://github.com/zai-org/ZCode>                                                            |
| 参考 commit    | [`a4b4445`](https://github.com/zai-org/ZCode/commit/a4b4445141eb7d3b3e99eada9292775383bfc44e) |
| commit 说明    | `chore: sync ZCode source v4.0.0`（即 `v4.0.0` tag）                                          |
| 本仓库对应改动 | `67cefce1`（分支 `feat/composer-thought-slider-status-capsules`）                             |
| 本仓库基线     | `578d59a0`（`v3.22.2`）                                                                       |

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

第一批完成两块用户可见功能：

1. **思考难度滑块** —— 选择思考档位时出现的离散滑杆
2. **发送后状态胶囊** —— 发送聊天后，输入框上方展示活跃分支、改动文件、正在执行的条目

另有若干同批完成的基础设施改动（Git 数据 context、i18n 词条）。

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

## 五、验证记录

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

## 六、当前进度与后续

第一批完成上述两块功能。上游 4.0 相对本仓库仍有大量未移植内容：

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

后续按功能域分批推进，先做 UI 与 CLI 主线，每批独立验证与提交。

## 七、已知取舍

1. **云套餐分组未移植**：上游合并面板带 `providerMenu`（个人/团队套餐分组与账号切换），属排除范围。副作用是合并面板的模型列表为单层，没有供应商二级导航。
2. **单文件审阅跳转未打通**：本地 `onOpenGitReview` 只接受 `sourceId`，不支持指定单个文件。胶囊列出文件路径，点击等同「查看全部变更」，未伪造只接受 sourceId 的接口签名。

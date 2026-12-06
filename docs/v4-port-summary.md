# ZCode 4.0 → 当前版本：新增与修复清单

本文只回答两件事：**从上游 4.0 搬来了什么新功能**、**修好了什么缺陷**。
技术细节、取舍理由、未移植项见 [upstream-v4-port-batch1.md](./upstream-v4-port-batch1.md)。

| 项目     | 值                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 参考上游 | `zai-org/ZCode` commit [`a4b4445`](https://github.com/zai-org/ZCode/commit/a4b4445141eb7d3b3e99eada9292775383bfc44e)（v4.0.0） |
| 起点版本 | v3.22.2（`578d59a0`）                                                                                                          |
| 落地版本 | **v3.24.0 / v3.24.1**                                                                                                          |
| 提交数   | 30（含 2 个发布提交）                                                                                                          |

## 仓库地址（给其他 Agent 检索用）

| 角色           | 地址                                                                               | 用途                                 |
| -------------- | ---------------------------------------------------------------------------------- | ------------------------------------ |
| 上游（对照源） | <https://github.com/zai-org/ZCode>                                                 | 所有「上游实现长什么样」都以这里为准 |
| 上游目标提交   | <https://github.com/zai-org/ZCode/commit/a4b4445141eb7d3b3e99eada9292775383bfc44e> | 即 `v4.0.0` tag，本文全部对照基于它  |
| 本仓库         | <https://github.com/ImYoyoData/Yoyo-code>                                          | 移植落地处                           |
| 本次改动区间   | <https://github.com/ImYoyoData/Yoyo-code/compare/v3.22.2...v3.24.1>                | 30 个提交的完整 diff                 |

### 直接取上游代码的方式

```bash
# 只取那一个提交，不合并、不改本地工作区
git remote add upstream https://github.com/zai-org/ZCode.git
git fetch upstream tag v4.0.0 --no-tags

# 建只读工作树，便于逐文件对照（推荐，避免污染当前分支）
git worktree add ../zcode-upstream-v4 v4.0.0

# 用完清理
git worktree remove ../zcode-upstream-v4 --force
```

### 检索建议

- **上游路径 = 本地路径**：两边包结构一致（`packages/ui`、`packages/shared`、`apps/zcode-cli`），
  直接按同名文件 diff 即可，例如：

  ```bash
  diff packages/ui/src/v4/ConversationStatusPanel.tsx \
       ../zcode-upstream-v4/packages/ui/src/v4/ConversationStatusPanel.tsx
  ```

- **架构不同，不能 merge**：本仓库 fork 自上游 `v3.14.0`（`872ad960`），之后各自演进。
  上游用压缩的 `chore: sync ZCode source vX.Y.Z` 提交，合并基点早已失效，只能手工移植。
- **上游缺陷记录**：`docs/issues/` 下按主题分目录，`Status: done` 表示上游已修；
  `needs-triage` 表示上游自己都还没修，不要当成「已修 bug」搬。
- **`#src/` 是上游内部别名**：上游 `packages/services`、`packages/shared` 内部用 `#src/...`，
  本地对应位置用相对路径，移植时需改写（已在各提交里处理）。

---

## 一、新增功能

### 1. 思考难度滑块

**做什么**：模型选择与思考档位合并成一个入口，档位从下拉菜单变成可拖的离散滑杆。

**用起来**：输入框上方点模型按钮 → 面板里有「模型搜索框 + 模型列表 + 思考强度滑杆」。

- 滑杆是胶囊轨道 + 每档一个圆点 + 白色圆形滑块
- 低于最高档时轨道是绿色；拉到最高档显示右蓝左绿的渐变，并有气泡流动动画
- GLM Highspeed 模型换成蓝→紫渐变
- `off` / `none` 等「关闭思考」的档位不占进度，选中时滑杆不填充
- 只有单档位的模型不渲染滑杆（避免误以为能调）

**新增文件**
| 文件 | 作用 |
| --- | --- |
| `packages/ui/src/chat-input-toolbar/ComposerModelMenu.tsx` | 合并面板主体：搜索、列表、档位标题、滑杆 |
| `packages/ui/src/chat-input-toolbar/composer-thought-slider.css` | 滑杆全部样式（轨道、圆点、滑块、渐变、气泡、reduced-motion） |
| `packages/ui/src/chat-input-toolbar/ComposerEffortHeading.tsx` | 「思考强度 + 当前档位 + 快捷键」标题行 |
| `packages/ui/src/chat-input-toolbar/composerThoughtDisplay.ts` | 纯函数：进度计算、关闭档位判定、Highspeed 判定 |
| `packages/ui/test/composerThoughtSlider.test.ts` | 5 项单测 |

**改动文件**：`ModelConfigSelect.tsx`（新增 `composerOptions`，合并模式改用 Popover + listbox）、`V4ComposerToolbar.tsx`、两个 i18n 语言包。

---

### 2. 发送后的状态胶囊

**做什么**：发出消息后，输入框上方出现一行胶囊，展示「现在在干什么」。

**四类胶囊**
| 胶囊 | 展示内容 |
| --- | --- |
| 目标 | 运行中的目标与耗时，可暂停/继续 |
| 计划 | `处理中 / 已完成 / 待处理` + `已完成数/总数`，展开看逐项 |
| 改动文件 | `N 个文件变更` + `+新增 −删除`；展开列出**每个文件的路径与各自 +/- 行数** |
| 活跃 | 正在执行的后台命令、工作流、子代理；展开看标题与**实时耗时**，可打开或取消 |

**细节**

- 一行装不下时只折叠这三类，折叠后保留图标与数字（`todo`/`git`/`activity`）
- 折叠判定按「完整文案」量宽，不用折叠后的宽度反推，避免显隐反复跳动
- 同一行一次只展开一个胶囊
- 草稿态不显示（与上游一致：草稿还没有会话）

**新增文件**
| 文件 | 作用 |
| --- | --- |
| `packages/ui/src/v4/ComposerStatusBar.tsx` | `ComposerStatusRow`（收纳）+ `StatusCapsule`（单胶囊）+ 四类胶囊组装 |
| `packages/ui/src/v4/stoppableWork.ts` | `canShowStopControl`：停止入口的安全判定 |

**改动文件**：`SessionPane.tsx`（挂载胶囊行、传数据）、`WorkspaceShellLayout.tsx`（提供 Git context）、`useGitRepository.ts`（新增 `GitStatusRepositoryContext`）、i18n。

---

### 3. 供应商两级导航

**做什么**：合并面板顶部有供应商行（图标 + 名称 + 接入标签 + 箭头），点进去看该供应商的模型。

- 桌面：鼠标悬停展开、点击或 `→` 进入，按真实几何判断离开
- 窄屏：点击进入，上方有「返回」
- 悬停展开不抢搜索框焦点
- 切换供应商后清空搜索词

**新增文件**：`ComposerProviderMenu.tsx`、`ComposerTriggerTransition.tsx`（展开时触发器上移淡出，换成「选择模型」）

---

### 4. 工具卡改进

| 功能       | 说明                                                                                |
| ---------- | ----------------------------------------------------------------------------------- |
| 进度条     | 工具摘要行显示细进度条：有比例走确定进度，无比例走不确定扫光，可带说明文字          |
| 网页抓取卡 | 新增独立渲染器，显示被抓取的 URL，运行中显示「正在抓取」                            |
| 命令展开   | 命令区默认限高 3 行，超出时出现「展开命令」，展开到 10 行可滚动                     |
| 会话工具卡 | `ListSessions` / `ReadSession` / `SendToSession` / `WaitSessions` 不再掉进原始 JSON |

**新增文件**：`ToolCallProgressIndicator.tsx`、`presentationCapabilities.tsx`、`ToolPresentation.tsx`、`useToolPresentationHostCapabilities.ts`、`renderers/web-fetch.tsx`、`renderers/ExecuteCommand.tsx`、`ToolCallBlocks/session/`（6 个文件）

---

### 5. 图片预览编辑器

**做什么**：预览图片时可缩放、平移、标注（文字/画笔），并可复制、下载、加入对话。

- 消息里的图片文件提及变成可点按钮，点开就是这套预览
- 从当前 workspace 的 Host 读原图，不按展示文件名猜路径
- 按文件名判断像素比，矢量图/高分屏不糊

**新增文件**：`image-preview-editor/`（11 个文件）、`file-menu/`（14 个文件：系统应用选择、另存为、产物另存）、`lib/copyPreviewImage.ts`、`lib/imagePreviewDownload.ts`、`hooks/useImageFilePreview.ts`、`v4/ConversationImageFileMention.tsx`

**改动文件**：`previewPaneImageContent.tsx`、`image-preview-dialog.tsx`、`ConversationUserInputContent.tsx`、`ConversationRowView.tsx`

---

### 6. 子代理控制

- 活跃胶囊里能看到正在跑的子代理（标题、阻塞标记、实时耗时）
- 可点开右侧子标签，也可直接停止

**怎么停的**：没有搬上游的 `stopControl`（它依赖本地没有的 `executionId`），而是复用现有 `cancelBackgroundWork(workId)`——子代理在 core 里以 `taskKind: "subagent"` 注册成 `local_agent`，`stopBackgroundTask` 本来就有专门分支。

---

### 7. 基础设施

| 内容                                    | 说明                                                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `packages/session-control`              | 会话控制契约包（CLI/App 两类调用方），**103 项测试全部通过**                                                        |
| `packages/shared/src/sqlite-migrations` | SQLite 迁移基础设施（备份、恢复、表快照、旧库识别）                                                                 |
| `blockIndex` 块顺序规则                 | Anthropic 要求 tool_use 在文本之后；新增块序号 + 两条重排规则                                                       |
| 平台能力类型                            | `FileApplicationInfo`、`FileApplicationTarget`、`MaterializeWorkflowArtifactFile*`，`IPlatformService` 四个可选方法 |

---

## 二、修复的问题

### 1. 签名修复后每轮重发 reasoning（CLI）

**现象**：每次请求都先 400，再本地去掉签名重发才成功。每轮多一次失败请求和一次零延迟重试，而且模型每轮都看不到之前的思考。

**根因**：修复只改「本次请求副本」，历史里的签名块不变，下个请求又发出去、又被拒。而块一旦放回，它缺席期间生成的 thinking 也会失效。

**修法**：修复成功后产出的 assistant 记 `signedReasoningReset`；后续请求把**最后一个标记之前**的签名块按同一规则清掉，前缀与修复那次逐字节一致。

**文件**：`contracts/model/index.ts`、`adapters/reasoning-history-normalization.ts`、`runner-stream.ts`、`runner-generate.ts`、`core/agent/message-history.ts`、`session-history-hydrator.ts`、`message-persistence.ts`、`turn-step-finish.ts`、`runtime/types.ts`、`runtime/methods/model.ts`

**测试**：`signed-reasoning-reset.test.ts`（3 项）

---

### 2. OpenAI 加密推理未剔除（CLI）

**现象**：换组织 API Key、网关路由到别的上游账号、或密文过期后，后续每个请求（含 compact）都重放同一段密文并失败。

**根因**：本地对 OpenAI **完全不投影推理历史**（只处理 anthropic），跨模型规则拦不住。

**修法**：新增 `hasOpenAiEncryptedReasoning` 判定、`normalizeOpenAiReasoningHistory`（跨模型剔除 + 标记前清理）、`isOpenAiEncryptedReasoningRejection`（结构化错误码 + 兼容网关原文），请求投影增加 openai 分支。

**文件**：`adapters/transform.ts`、`reasoning-history-normalization.ts`、`runner.ts`、`runner-stream.ts`、`runner-generate.ts`

**测试**：`openai-encrypted-reasoning.test.ts`（8 项）

---

### 3. 一个装饰字段偏斜就让会话卡死（协议）

**现象**：CLI 给某个工具新增 `display` 键、渲染侧镜像没跟上时，整帧被 `frameAssemblyInvalidPayload` 拒；恢复阶梯在同一份内容上重试，而每次快照都重放同一份存量载荷 → 会话永久停在 `fault.subscription.recoveryFailed`。

**根因**：`display` 是装饰载荷，却长在 liveness 关键的信封里做硬校验。

**修法**：四个嵌入点统一改成 `.optional().catch(undefined)`——解析不过就退化成「这张卡没有载荷」，卡片按纯文本渲染。严格性没有丢：渲染侧本来按 kind 逐个 strict 解析。

**文件**：`shared/zcode-protocol-v4/toolDisplay.ts`、`rows.ts`、`snapshot.ts`、`workflow-row-meta.ts`

**测试**：`display-envelope-degradation.test.ts`（4 项）

---

### 4. Claude 风格问答结果解析不出（UI）

**现象**：用户明明答过了，工具块却显示「没有可回答的问题」。

**根因**：Claude 系的 `AskUserQuestion` 结果是 `"问题"="答案"` 文本，不是 JSON，本地只认 JSON。

**修法**：新增文本解析，先认整段文本、再认 JSON，`record.text` 里藏着的也认。空答案保留为空串（跳过自由输入是有效选择）。

**文件**：`ui/lib/askUserQuestion.ts`

**测试**：`askUserQuestionAnswers.test.ts`（6 项）

---

### 5. pptx 图表提示 XSS（依赖补丁）

**现象**：PPT 图表 tooltip 里的 `seriesName` / 数值被 ECharts 当 HTML 渲染，可注入脚本。

**修法**：补丁按文本转义所有动态字段（`& < > " '`）。

**文件**：`patches/@aiden0z__pptx-renderer@1.2.4.patch`

---

### 6. 菜单元件监听器累积（依赖补丁）

**现象**：键盘输入期间每按一键都叠加一对 `document` 监听且永不回收，长会话内存随按键线性增长。

**修法**：挂新监听前先移除上一轮未被鼠标事件消费的 `once` 监听。

**文件**：`patches/@radix-ui__react-menu@2.1.16.patch`

---

### 7. 折叠面板批量挂载样式抖动（依赖补丁）

**现象**：隐藏的详情节点没有可测尺寸，逐个写样式再读几何会在批量挂载时反复刷新样式。

**修法**：对 `hidden` 节点直接推进 presence 状态，跳过测量。

**文件**：`patches/@radix-ui__react-collapsible@1.1.12.patch`

---

### 8. Excel Canvas 链接绕过校验（依赖补丁 + 组件）

**现象**：Excel 的 Canvas 单元格、图片、形状里的链接直接 `window.open`，绕过 DOM 层 `<a>` 校验。

**修法**：补丁把该出口交给 `onOpenLink`；组件侧用 `sanitizeDocumentHref` 过滤后再走受控 Browser 入口，不安全链接记日志并阻断。

**文件**：`patches/@extend-ai__react-xlsx@0.16.0.patch`、`ui/previewPaneOfficeXlsxContent.tsx`

---

### 9. 文件提及丢弃真实目标（UI）

**现象**：文件提及只剩蓝色文字，消息层拿不到真实路径，图片打不开。

**修法**：解析时保留 Markdown 链接的 destination（只还原标点转义，保留 Windows 反斜杠），文件提及变成可点预览。

**文件**：`ui/mentions/mentionMarkdown.ts`、`v4/ConversationImageFileMention.tsx`、`ConversationUserInputContent.tsx`、`ConversationRowView.tsx`

---

### 10. 命令缓存跨远端设备串数据（UI）

**现象**：同 home 的两台远端「用户」都没有 identity、路径都是 home，于是 B 复用 A 的在途请求，A 的迟到结果通过 B 的判定 → B 显示 A 的命令，开关还会把 A 的命令提交到 B 的服务上。

**修法**：把 authority 并入请求键、迟到判定和已加载投影，Scope 目标整组参与比对。

**文件**：`ui/store/commandsStore.ts`、`ui/hooks/useCommands.ts`

---

### 11. 「在文件管理器中显示」只开目录（UI）

**现象**：定位到文件时只打开所在文件夹，不选中目标文件。

**修法**：复用 `openInEditor` 的 finder / explorer 分支（本机 `showItemInFolder`，WSL 走 UNC + `/select`），失败时回退到打开目录。

**文件**：`ui/hooks/useFileContextActions.ts`

---

## 三、没有移植的部分

按你的要求排除了：**语音**、**登录**、**云服务账号 / 套餐 / 订阅**。除此之外品还有五块没做：

| 未移植                                   | 卡在哪                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| 工作流留白补全 `FillWorkflowHole`        | 贯穿 54 个引擎文件；本地连 `hole-reached` 事件都没有                     |
| server 远端（连到已在跑的 zcode-server） | 类型一改牵出 6 处穷尽分支，再往下是协议快照、desktop 注册表、server 后端 |
| 应用控制 `services/app-control`          | 依赖 `project`(818 行) + `project-storage`(2080 行) + 上面的 server 远端 |
| 手机远控（relay v2）                     | 本地完全没有 relay 协议与 UI shell（1025 行起）                          |
| 按 scope 分库的迁移系统                  | 与 `project-storage` 共享备份目录与迁移结果，必须一起做                  |

最后两块互相咬合，实测确认：上游 `taskIndexRepo` 里迁移之后紧接着就是 `projectStorage.migrate(...)`，且迁移器已从同步改成异步（本地 5 个调用点都没 `await`）。硬搬会让迁移与后续查询竞争，动的是用户数据库，所以没有半途合进去。

---

## 四、怎么验证

```bash
pnpm typecheck                    # 通过
pnpm lint                         # 0 error（139 条 warning 为改动前既有）
pnpm architecture:check --changed # 0 违规

# 新增/相关单测
npx tsx --test packages/ui/test/composerThoughtSlider.test.ts
npx tsx --test packages/ui/test/stoppableWork.test.ts
npx tsx --test packages/ui/test/toolCallProgress.test.ts
npx tsx --test packages/ui/test/askUserQuestionAnswers.test.ts
npx tsx --test apps/zcode-cli/packages/adapters/test/signed-reasoning-reset.test.ts
npx tsx --test apps/zcode-cli/packages/adapters/test/openai-encrypted-reasoning.test.ts
npx tsx --test apps/zcode-cli/packages/adapters/test/assistant-block-order.test.ts
npx tsx --test apps/zcode-cli/packages/bootstrap/test/display-envelope-degradation.test.ts

# session-control 自带的 103 项
npx vitest run --config packages/session-control/vitest.config.ts
```

运行时验证：Web 端启动后确认合并面板渲染出「模型」标题、搜索框、供应商行、管理模型入口（已截图确认）。

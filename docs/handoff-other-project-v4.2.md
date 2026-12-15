# 给另一个项目的 4.2.0 修复移植指令

> 用途：把这份文档直接发给另一个项目的维护者或 Agent，让对方按同一上游、同一范围完成移植。
> 本文只描述「要改什么、改哪里、怎么验证」，不依赖本仓库的提交历史。
>
> 参考实现与取舍细节见本仓库 `docs/upstream-v4.2-fixes-port.md`；本文是可独立执行的交接版。

## 0. 可直接发给对方 Agent 的指令

```text
请按下面这份《给另一个项目的 4.2.0 修复移植指令》修改当前项目。

上游：https://github.com/zai-org/ZCode
目标 commit：82a618d43999f50b22115cfba5d602ec2c6b9e8b（chore: sync ZCode source v4.2.0）
对照基线：a4b4445141eb7d3b3e99eada9292775383bfc44e（v4.0.0）

硬性排除：OAuth/登录、Coding Plan/项目 Access Token、云服务账号/订阅/配额、官方 MCP、
远程 server/source server、手机远控 relay、Bots、data-sync、遥测看板、语音、Chrome 扩展桥、
托管 worktree 库存。不要为了这些功能引入新的云依赖。

只移植本文第 7 节的 13 项本地修复/功能。每项先确认目标文件存在；文件不存在或仍是 3.x 结构时，
先说明缺口，不要直接套 4.2.0 的补丁。每完成一项运行对应测试，最后运行本文第 9 节的验证命令，
并输出「改了哪些文件、为什么、验证结果、未完成项」。
```

## 1. 上游与目标

| 项目        | 值                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| 上游仓库    | <https://github.com/zai-org/ZCode>                                                                       |
| 目标 commit | [`82a618d4`](https://github.com/zai-org/ZCode/commit/82a618d43999f50b22115cfba5d602ec2c6b9e8b)（v4.2.0） |
| 对照基线    | [`a4b4445`](https://github.com/zai-org/ZCode/commit/a4b4445141eb7d3b3e99eada9292775383bfc44e)（v4.0.0）  |
| 差异范围    | 只取 `a4b4445..82a618d`，不要取 4.0 之前的历史                                                           |
| 分支建议    | 新建 `port/upstream-v4.2-fixes`，每项一个独立提交                                                        |

## 2. 硬性排除范围

以下内容**不要移植**，也不要因为移植某项修复而重新引入这些依赖：

- OAuth、登录、账号、Coding Plan、Project Access Token、云端订阅/配额/账单
- 官方 MCP、官方命令端点、feedback 上传、遥测看板
- 远程 server、source server、web-remote-relay、手机远控、Bots、data-sync
- 语音输入/输出
- Chrome 扩展桥、托管 worktree 库存、GitPane 仓库级 Review/分支比较
- 新增语言包（es/hi/id/pt/tr）、内置供应商预设（GLM-5.4/Gemini 4/MiniMax M4/TokenHub）
- Google Gemini 协议支持（`providerReplay`、`@ai-sdk/google`）
- 桌面自动更新/安装器签名/文件关联

如果目标项目本来就有上述能力，只允许做「不改变云依赖边界」的兼容性修复，不做功能扩展。

## 3. 开工前检查

```bash
# 1. 记录当前分支与干净状态
git status --short
git branch --show-current

# 2. 取上游代码（只读 worktree，避免污染当前分支）
git remote add upstream https://github.com/zai-org/ZCode.git 2>/dev/null || true
git fetch upstream 82a618d43999f50b22115cfba5d602ec2c6b9e8b --no-tags
git worktree add ../zcode-upstream-420 82a618d43999f50b22115cfba5d602ec2c6b9e8b

# 3. 确认目标项目包结构
ls apps/zcode-cli/packages 2>/dev/null || ls packages 2>/dev/null
```

如果目标项目没有 `apps/zcode-cli`，先确认它是否把 CLI 放在别处；不要按本文路径硬改。

## 4. 每项的统一工作方法

每一项都按同一顺序做：

1. 在目标项目定位文件；
2. 用下面的命令看上游 4.2.0 的精确 diff；
3. 只移植与该项有关的 hunk；
4. 补/改对应测试；
5. 运行目标包 typecheck 与测试；
6. 提交，提交信息写清楚上游 commit 与修复点。

```bash
# 单文件 diff
git diff a4b4445 82a618d -- <path>

# 一组文件 diff
git diff a4b4445 82a618d -- <path1> <path2> <path3>
```

如果目标文件与上游 4.0.0 差异很大，先运行：

```bash
git diff --no-index <目标文件> ../zcode-upstream-420/<同路径>
```

确认它是「旧版本结构」还是「已有 4.0 移植」。旧版本结构不要硬套 4.2.0，先记录缺口。

## 5. 依赖构建顺序

目标项目如果也是 monorepo，修改以下包后先 build 再 typecheck，否则会读到旧 `dist`：

```bash
pnpm --dir apps/zcode-cli --filter @zcode/contracts build
pnpm --dir apps/zcode-cli --filter @zcode/dynamic-workflow build
pnpm --dir apps/zcode-cli --filter @zcode/dynamic-workflow-runtime build
```

根包类型检查与 CLI 类型检查分开跑：

```bash
pnpm typecheck
pnpm -r --dir apps/zcode-cli typecheck
```

## 6. 移植清单总览

| 序号 | 项目                            | 优先级 | 主要风险                          |
| ---- | ------------------------------- | ------ | --------------------------------- |
| 1    | Windows 文件锁 delete-pending   | P0     | 仅 Windows 时序，POSIX 不能回归   |
| 2    | 自动 git 快照加固               | P0     | 安全边界；不能执行仓库配置        |
| 3    | 日志脱敏保留 token 计数         | P1     | 不能放行真正凭据键                |
| 4    | 本地 Provider 配置错误分类      | P1     | 不能改写 401/403 的既有 reason    |
| 5    | OpenCode Go Gemini 入口         | P2     | 只认 `/inference/go/`             |
| 6    | memory 写入权限收紧             | P0     | 安全修复；不能重新开自动放行      |
| 7    | `uniq` 输出参数只读策略         | P0     | 安全修复；注意 BSD/GNU 参数顺序   |
| 8    | 技能扫描容错和超长描述          | P1     | 插件根仍保持整根失败              |
| 9    | 相同调用相同结果提醒            | P2     | 轮询类工具必须豁免                |
| 10   | PDF 附件页数上限                | P1     | 页数未知/路径非 `.pdf` 时不能替换 |
| 11   | workflow `world.run` 运行期授权 | P0     | 安全修复；fail-closed             |
| 12   | 主题跟随系统变化                | P2     | 只在 `system` 主题订阅            |
| 13   | 打开方式菜单缓存与防误点        | P2     | 只拦位置变化的指针点击            |

## 7. 逐项修改说明

### 7.1 Windows 文件锁 delete-pending（P0）

**问题**：Windows 上锁目录被上一持有者删除后，若仍有句柄打开，目录处于 delete-pending，
`mkdir(<file>.lock)` 返回 `EPERM`/`EACCES` 而不是 `EEXIST`。旧实现直接抛错，Host 换模型鉴权失败。

**上游文件**

- `packages/shared/src/node/atomicFileLock.ts`

**目标项目文件**

- `packages/shared/src/node/atomicFileLock.ts`

**关键改动**

- 新增 `isWindowsLockPathBusyError(error)`：仅 `process.platform === "win32"` 且错误码为
  `EPERM`/`EACCES` 时返回 true。
- 在 `acquireFileLock` 的 mkdir catch 里：
  - `const lockPathBusyOnWindows = !createdLock && isWindowsLockPathBusyError(error);`
  - 条件从 `!EEXIST && !lostCreatedLock` 改为额外允许 `lockPathBusyOnWindows`；
  - 等待上限耗尽、或没有重试预算时，若 `lockPathBusyOnWindows` 则抛原始错误；
  - POSIX 保持立即抛错。
- 不要改变 stale 锁回收顺序和 `maxWaitMs` 语义。

**测试**

- 上游：`apps/zcode-cli/packages/adapters/tests/file-lock-windows-mkdir-eperm.test.ts`
- 目标项目若用 vitest，可直接移植；若用 node:test，至少覆盖：
  - Windows 下连续两次 `EPERM` 后第三次成功；
  - 持续 `EPERM` 在 `maxWaitMs` 后抛原始错误；
  - POSIX 下 `EPERM` 立即抛错。

### 7.2 自动 git 快照加固（P0）

**问题**：自动 `git status` 不经过权限判定，会执行工作区 `git.exe`、仓库 `fsmonitor`/hooks/filter，
并继承 `GIT_DIR` 读到另一个仓库。

**上游文件**

- `apps/zcode-cli/packages/adapters/src/context/git-snapshot.ts`
- `apps/zcode-cli/packages/adapters/src/exec/windows-executable.ts`
- `apps/zcode-cli/packages/contracts/src/interfaces/context-source.port.ts`

**目标项目文件**

- 同名路径。

**关键改动**

1. `windows-executable.ts` 新增 `splitWindowsPath(value)`：按 `;` 拆分、去掉首尾引号、跳过空条目；
   `windowsExecutableCandidates` 改用它。
2. `git-snapshot.ts`：
   - 从 PATH 解析 git 绝对路径（`findExecutableOnPath`），不再裸名启动；
   - 丢掉继承的 `GIT_DIR`、`GIT_WORK_TREE`、`GIT_COMMON_DIR`、`GIT_INDEX_FILE`、
     `GIT_CEILING_DIRECTORIES`、`GIT_CONFIG_*` 等变量；
   - 用固定的 `-c`/`GIT_CONFIG_COUNT` 关掉 `core.fsmonitor`、`core.hooksPath`、filter driver；
   - status 前先执行
     `git config --includes --null --name-only --get-regexp '^filter\..*\.(clean|smudge|process|required)$'`；
     探测失败、解析异常、含 `=` 的 driver 且 Git < 2.31 时 fail-closed，不启动 status；
   - 是否仓库改为从真实路径向上查找 `.git`；分支名用 `symbolic-ref --short -q HEAD`；
   - 命令并行执行，避免串行超时。
3. 契约新增 `GitContext` 类型（如果目标项目不需要，可以保留 `Partial<EnvInfo>` 返回类型，
   只移植行为）。

**测试**

- 上游：`apps/zcode-cli/packages/adapters/tests/git-snapshot-hardening.test.ts`
- 最小单测：
  - `parseSnapshotGitFilterDrivers` 正确解析、非法键返回 null；
  - `supportsSnapshotGitConfigCount` 对 2.30/2.31 的判断；
  - `automaticGitEnv` 丢弃 `GIT_DIR` 并追加 filter 配置。

### 7.3 日志脱敏保留 token 计数（P1）

**问题**：敏感键名包含 `token` 就把 `inputTokens`、`maxOutputTokens`、`cacheReadTokens` 等计数删掉，
无法证明压缩为何连续触发。

**上游文件**

- `apps/zcode-cli/packages/adapters/src/logging/serialize.ts`
- `packages/shared/src/feedback-privacy/tokenCountKey.ts`

**目标项目文件**

- `apps/zcode-cli/packages/adapters/src/logging/serialize.ts`
- `packages/shared/src/token-count-keys.ts`（如果没有 feedback-privacy 目录，可单独放）
- `packages/shared/src/index.ts`（导出 `isTokenCountKeyName`）

**关键改动**

- 新增计数键白名单 `isTokenCountKeyName`；不要放行任意 `*_tokens`。
- `DefaultLogRedactor` 增加 `shouldRedact(key, value)`：
  - 键名不敏感 → 不脱敏；
  - 是计数键 → 不脱敏；
  - 值为 boolean/null/undefined → 不写 `[Redacted]`；
  - 其余敏感键仍写 `[Redacted]`。
- 注意 `password`/`token` 下的数字口令仍要删除。

**测试**

- 上游：`apps/zcode-cli/packages/adapters/tests/logging.test.ts`
- 至少覆盖：`inputTokens`/`maxOutputTokens` 保留；`apiKey`/`password`/`accessToken` 删除；
  `hasAccessToken: false` 不写成 `[Redacted]`。

### 7.4 本地 Provider 配置错误分类（P1）

**问题**：API Key 为空/格式错误发生在请求前，没有 HTTP 状态，旧分类落到
`model_request_failed / unknown`，界面看不出是没配好 Key。

**上游文件**

- `apps/zcode-cli/packages/adapters/src/model/errors.ts`
- `apps/zcode-cli/packages/adapters/src/model/failure-classifier.ts`
- `apps/zcode-cli/packages/adapters/src/model/provider-finish-business-error.ts`

**关键改动**

- `errors.ts` 新增：
  - `isLocalProviderConfigurationError(error)`：`AiSdkModelAdapterError` +
    `code === ProviderNotConfigured` + `context.reason === ProviderNotConfigured` +
    `context.source === Runtime`；
  - `findLocalProviderConfigurationError(error)`：沿 cause 链查找。
- `failure-classifier.ts` 在 abort 判断之后、idle timeout 之前：
  - 找到本地配置错误就返回 `ProviderNotConfigured`、`AuthRefresh`、`retryable: false`。
- `provider-finish-business-error.ts`：
  - 发现本地配置错误直接返回 `undefined`，不把它重建为供应商业务错误。
- 不要改写 401/403、业务码 1006 已归一出的 `auth_failed`。

**测试**

- 上游：`apps/zcode-cli/packages/adapters/tests/failure-classifier.test.ts`
- 覆盖：空 Key、格式错误 Key、带 cause 包装、401 仍走 auth_failed。

### 7.5 OpenCode Go Gemini 入口（P2）

**问题**：OpenCode Go 的 Gemini 路径不带 `x-opencode-session` 会 400 `MissingSessionID`。

**上游文件**

- `apps/zcode-cli/packages/adapters/src/model/opencode-session.ts`

**关键改动**

- 增加 `OPENCODE_GO_INFERENCE_PATH_PREFIX = "/inference/go/"`；
- `isOpenCodeGoBaseUrl` 在 `opencode.ai` 域下同时认 `/zen/go/v1` 和 `/inference/go/` 前缀；
- Zen 的 `/inference/<provider>/` 不发送会话头。

**测试**

- 覆盖：`/inference/go/v1beta` 命中；`/inference/openai/v1` 不命中；其他域名不命中。

### 7.6 memory 写入权限收紧（P0）

**问题**：前台 `Write`/`Edit` 写入 memory 目录内的 `.md` 曾按路径自动放行，绕过 `build` 审批和
`plan` 只读拒绝。

**上游文件**

- `apps/zcode-cli/packages/core/src/tool/executor/memory-file-permission.ts`（4.2.0 删除）
- `apps/zcode-cli/packages/core/src/tool/executor/permission-flow.ts`
- `apps/zcode-cli/packages/core/src/tool/executor/permission-input-recheck.ts`

**关键改动**

- 删除 `memory-file-permission.ts` 及 `applyMemoryFilePermission` 调用；
- `permission-flow.ts` 去掉 import 和调用，保留注释说明原因；
- `permission-input-recheck.ts`：
  - 去掉 `applyMemoryFilePermission`；
  - 保留/新增本地 `targetsMemoryFile` 判定，确保 `PermissionRequest` hook 把普通写入改写到
    memory 目录时仍重新弹确认；
- 不要删除后台 Extraction/Dream 的独立 `yolo` 约束。

**测试**

- 至少覆盖：`build` 下写 `MEMORY.md` 弹确认；拒绝后不落盘；`plan` 下拒绝；
  hook 改写 `updatedInput` 到 memory 目录仍弹确认。

### 7.7 `uniq` 输出参数只读策略（P0）

**问题**：`uniq [INPUT [OUTPUT]]` 的第二个位置参数会写文件，旧策略 `allowAnyArgs: true`
导致 Build 免审批写盘、Plan 放行。

**上游文件**

- `apps/zcode-cli/packages/core/src/tool/handlers/bash-readonly-policy-argv.ts`
- `.../bash-readonly-policy-callbacks.ts`
- `.../bash-readonly-policy-flags-text.ts`
- `.../bash-readonly-policy-simple-commands.ts`
- 文档：`apps/zcode-cli/docs/bash-tool-ast-permission-semantics.md`

**关键改动**

- 新增 `UNIQ_SAFE_FLAGS`：
  - 无值：`-c/-d/-D/-i/-u/-z/--count/--repeated/--unique/--ignore-case/--zero-terminated/--help/--version`；
  - 数字：`-f/-s/-w/--skip-fields/--skip-chars/--check-chars`；
  - 可选值：`--all-repeated`、`--group`（只接受 `=METHOD`）。
- 新增 `uniqCommandIsDangerous`：
  - 最多 1 个位置参数；
  - 出现首个位置参数后不允许任何后续参数（防 BSD `uniq a -c` 写 `-c`、GNU `uniq a -c b` 写 `b`）；
  - `--` 之后最多 1 个参数；
  - 未知选项、缺失数字参数直接拒绝。
- `READONLY_COMMAND_POLICIES` 中 `uniq` 从 `allowAnyArgs` 改为
  `safeFlags: UNIQ_SAFE_FLAGS, additionalCommandIsDangerousCallback: uniqCommandIsDangerous`；
- `hasKnownBashWriteOption` 对 `uniq` 返回 true 当有输出参数或未引用通配符；
- `evaluateBashReadonlyPolicy` 对 `uniq` 的通配符保守拒绝（本地解析器没有引号信息时，任何
  `*?[` 都拒绝）。

**测试**

- `uniq`、`uniq -c a.txt`、`sort a.txt | uniq -c` 仍只读；
- `uniq src dst`、`uniq a -c`、`uniq a -c b`、`uniq -f`、`uniq -f x a` 拒绝。

### 7.8 技能扫描容错和超长描述（P1）

**问题 A**：用户技能根下有一个读不出来的条目，整个根返回空，同根其他技能全部不可用。
**问题 B**：description 超过 1024 字符时整个 skill 被丢弃。

**上游文件**

- `apps/zcode-cli/packages/adapters/src/skills/index.ts`
- `apps/zcode-cli/packages/adapters/src/skills/scan.ts`

**关键改动**

- `scan.ts` 的 `ScanSkillFilesOptions` 增加 `onEntryError?: (path, error) => void`；
  - 单个子条目 `isLoadableSkillFile` 抛错时，有回调就跳过并回调，不传回调仍原样抛出；
- `index.ts` 的 `skillFilesUnderRoot`：
  - 非 plugin 根传 `onEntryError`，`ENOTDIR` 跳过，其余错误 push `skill_scan_failed` 诊断；
  - plugin 根保持整根失败；
- description 超长：
  - 截断到 `MAX_DESCRIPTION_LENGTH`，诊断从 error 降为 warning；
  - 截断时避免切断 UTF-16 代理对。

**测试**

- 根下两个技能，一个 `SKILL.md` 不可读：另一个仍被发现，诊断带条目路径；
- description 1025 字符：skill 仍加载，诊断 warning 且内容长度为 1024；
- plugin 根仍整根失败。

### 7.9 相同调用相同结果提醒（P2）

**问题**：模型在同一轮反复用相同输入调用同一工具并拿到相同结果，浪费上下文。

**上游文件**

- `apps/zcode-cli/packages/core/src/runtime/helpers/model-anomaly.ts`
- `apps/zcode-cli/packages/core/src/runtime/methods/turn-tool-warnings.ts`
- `.../turn-loop-state.ts`、`turn-loop.ts`、`turn-tools.ts`
- `apps/zcode-cli/packages/contracts/src/config/index.ts`
- `apps/zcode-cli/packages/contracts/src/events/session.events.ts`

**关键改动**

- `model-anomaly.ts` 增加：
  - `SettledToolCallForAnomaly`；
  - `detectRepeatedToolResultWarnings`；
  - `buildRepeatedToolResultReminderBody`；
  - 10 个批次窗口、结果摘要 sha256、同一键只提醒一次；
  - 豁免 `TaskOutput` 及其别名、`TaskStop`、`TodoRead/Write`、`CronList`、`OffPeakList`、
    `GetWorkflowRun/ListWorkflowRuns`、`WaitForMcpServers`。
- `RegularTurnLoopState` 增加 `repeatedToolResultHistory`、`repeatedToolResultWarnedKeys`；
  新用户输入进入当前 turn 时清空。
- `turn-tool-warnings.ts` 增加 `results` 参数和 `handleRepeatedToolResultWarnings`；
- `turn-tools.ts` 调用时传 `results`；
- 事件枚举增加 `repeated_tool_result`；
- 配置增加 `repeatedToolResultWarningThreshold`（默认 2）。

**测试**

- 两个批次相同调用相同结果 → 一条提醒；第三个批次不再提醒；
- 结果不同 → 不提醒；
- `TaskOutput` → 豁免。

> 注意：本项不要顺带移植 `repetition-loop.ts` 的“重复循环中断重发”，那是另一项。

### 7.10 PDF 附件页数上限（P1）

**问题**：PDF 附件只按 20MiB 和 `%PDF` magic 判断，超过 Read 整读上限（10 页）的 PDF 也整份发送；
Read 工具却会拒绝同一个文件。

**上游文件**

- `apps/zcode-cli/packages/contracts/src/model/index.ts`（`AttachmentRef.pageCount`）
- `.../model/media-policy.ts`
- `.../tools/read-pdf.ts`
- `apps/zcode-cli/packages/core/src/runtime/helpers/attachment-pdf.ts`
- `.../attachment-media-resolver.ts`
- `.../attachments.ts`
- `.../media-capability.ts`
- `.../media-attachment-path.ts`
- `apps/zcode-cli/packages/core/src/runtime/deps.ts`
- `apps/zcode-cli/packages/core/src/runtime/methods/model.ts`
- `.../turn.ts`、`steering.ts`
- 文档：`apps/zcode-cli/docs/design/v2/message-attachments.md`「PDF 附件的页数上限」

**关键改动**

1. `AttachmentRef` 增加 `pageCount?: number`，JSON schema 增加
   `pageCount: { type: "integer", minimum: 1 }`。
2. `read-pdf.ts` 增加：
   - `isPdfPath`（只认 `.pdf` 后缀，大小写不敏感）；
   - `rejectsPdfPagesForImages`（`supportsImage === false`）；
   - `modelReadsPdfPages`（`supportsPdf === true && supportsImage !== false`）。
3. `media-policy.ts` 增加：
   - `isPdfOverWholeInputPageLimit`；
   - `createPdfPageLimitReferenceText`；
   - `canReadPdfPageLimitReference`；
   - `base64PayloadByteLength`、`formatPdfReferenceSize`、转义。
4. `attachment-pdf.ts` 增加 `readPdfAttachmentPageCount`：
   - 本地路径直接取；
   - artifact URI 先 `ensureMediaAttachmentPath` 物化；
   - 端口未配置/取不到页数 → undefined，整份发送；
   - 取消错误按取消上抛；
   - 日志 `turn.attachment.pdf_page_limit_exceeded` / `pdf_page_count_unavailable`。
5. 「附件解析」：
   - inline PDF 在 persist 后按 artifact URI 取页数；
   - local PDF 按本地路径取页数；
   - 写入 `contentBlock.source.pageCount`。
6. `media-capability.ts`：
   - 增加 `omittedPdfPageLimitCount`；
   - 模型可按页读、页数 > 10、引用路径以 `.pdf` 结尾 → 换成引用文字；
   - 否则保持整份发送；
   - fast path 也要检查 `messages.some(hasPdfOverPageLimit)`。
7. `media-attachment-path.ts` 增加 `omitPathTextFor`，超限 PDF 不再追加路径行；
   `model.ts` 用 `isPdfPageLimitReference(block, model.properties.inputFormat)` 判断。
8. `turn.ts` / `steering.ts` 把 `logger`、`pdfDocumentPort` 传给 `resolveTurnAttachments`。

**测试**

- 23 页 PDF、模型支持 PDF+图片 → 无 dataUrl，文本含 `23 pages`、路径、`Maximum 20 pages per request`；
- 10 页/页数未知 → 仍为 file block；
- `supportsImage: false` → 仍为 file block；
- 路径 `/tmp/report.bin` → 不替换；
- `supportsPdf: false` → 走原能力省略文案，不计入页数上限。

### 7.11 workflow `world.run` 运行期授权（P0）

**问题**：`world.run` 只在编译期授权，运行期不复验；脚本可绕过 lowering 直接拿宿主桥发 `run`。

**上游文件**

- `apps/zcode-cli/packages/dynamic-workflow/src/engine/engine.ts`
- `.../engine-state.ts`
- `.../engine-world.ts`
- `.../types.ts`
- `apps/zcode-cli/packages/dynamic-workflow-runtime/src/harness.ts`
- `apps/zcode-cli/packages/bootstrap/src/app/dynamic-workflow-run-launch.ts`
- `.../dynamic-workflow-snippet-service.ts`

**关键改动**

- `EngineConfig` 增加 `worldRunCommands?: ReadonlySet<string>`；
- `EngineState` 增加 `worldRunCommands(): ReadonlySet<string>`；
- 引擎构造时保存，缺席按空集（fail-closed）；
- `readWorld` 在 `nextOrdinal`、journal、driver 之前：
  - `op === "run"` 时检查 `args[0]` 是否在集合；
  - 不在则 `failRun(new WorkflowError("UndeclaredWorldRun", ...))` 并 reject；
  - 错误信息里的站点/命令截断到 120 字符；
- `harness` 的 `RunWorkflowOptions` 增加 `worldRunCommands` 并传给 `EngineConfig`；
- `launchDynamicWorkflowRun` 传 `compiled.declaredRunCommands`；
- snippet 服务传 `new Set(worldRun.commands)`；
- `WorkflowErrorCode` 增加 `UndeclaredWorldRun`。

**测试**

- 已声明命令执行并落 `world-run`；
- 未声明命令 reject、driver 未调用、journal 无节点；
- 无命令集时所有 run 都拒绝；
- `read` 不受影响。

### 7.12 主题跟随系统变化（P2）

**问题**：`theme === "system"` 时 memo 组件不随系统外观变化重渲染，内容停在旧配色。

**上游文件**

- `packages/ui/src/useTheme.ts`

**关键改动**

- 新增 `useResolvedTheme(theme)`：
  - `useSyncExternalStore` 订阅 `document.documentElement` 的 `class`；
  - 数据源取已应用的 `dark` class，不直接订阅 `matchMedia`；
  - 非 `system` 不订阅；
  - server snapshot 按浅色。
- `useTheme` 保留原有 applyTheme/store 逻辑，`matchMedia` 监听保留。

**测试**

- 若目标项目有 DOM 测试环境：切换 `system` 后改变根节点 class，订阅组件重渲染；
- 非 `system` 不订阅。

### 7.13 打开方式菜单缓存与防误点（P2）

**问题**：每次打开「打开方式」先清空成「加载中」，异步结果回来后菜单项下移，用户点到别的项。

**上游文件**

- `packages/ui/src/file-menu/fileApplicationCache.ts`（新增）
- `.../useFileApplications.ts`
- `.../FileApplicationChoices.tsx`
- `.../FileApplicationSubmenu.tsx`
- `packages/ui/src/components/ui/menuLayoutShiftGuard.ts`（新增）
- `.../dropdown-menu.tsx`
- `.../context-menu.tsx`
- `packages/ui/src/lib/openWithEditors.ts`（`getEditorDisplayName`）
- `packages/ui/src/i18n/locales/zh-CN.ts` / `en-US.ts`
  （`appHeader.editorName.explorer`）

**关键改动**

- 关联应用缓存两层：
  - `workspaceIdentity + 完整路径` 缓存候选 10 分钟、最多 128 条；
  - `workspaceIdentity + 扩展名` 记录候选数，首次查询按同类型上次数量预留占位行；
  - 空结果不缓存，但清掉旧列表。
- `useFileApplications`：
  - 打开时先用缓存出完整列表，后台刷新；
  - 查询中按 `predictedCount` 预留；
  - 失败时保留已有列表，不清空。
- `useMenuLayoutShiftGuard`：
  - 监听菜单内容高度/项顺序；
  - 变化后 400ms 内吞掉指针点击；
  - 键盘 Enter 不拦；
  - 搜索框输入造成的高度变化不算；
  - 菜单关闭/卸载时清理。
- `DropdownMenuContent` / `ContextMenuContent` 接入 guard 的 ref 和事件；
- `getEditorDisplayName` 按 editor id 翻译 `explorer`，找不到就用 main 下发的 name。

**测试**

- 同一文件第二次打开：先出现完整列表，不出现单项「加载中」；
- 异步结果回来后点击位置变化的项被吞掉，菜单保持打开；
- 点击位置未变的项正常触发；
- 键盘 Enter 正常触发。

## 8. 建议提交拆分

每项一个提交，推荐顺序：

```text
fix(shared): harden Windows file lock delete-pending handling
fix(adapters): harden automatic git snapshot against repo config
fix(adapters): preserve token counters in log redaction
fix(adapters): classify local provider configuration errors
fix(adapters): recognize OpenCode Go inference path
fix(core): remove implicit memory file write permission
fix(core): treat uniq output argument as a write
fix(adapters): isolate unreadable skill entries and truncate descriptions
feat(core): warn on repeated tool calls with identical results
feat(core): cap whole-input PDF attachments by page count
fix(dynamic-workflow): enforce declared world.run commands at runtime
fix(ui): resolve system theme changes for memoized content
fix(ui): stabilize open-with menu after async application lookup
```

如果目标项目用 squash merge，可以把同一子系统的第 2、3、4 项合并，但不要把所有项压成一个提交。

## 9. 验证清单

完成全部项后运行：

```bash
# 根项目
pnpm typecheck
pnpm lint
pnpm architecture:check --changed

# CLI 各包
pnpm -r --dir apps/zcode-cli typecheck

# 新/相关单测（按目标项目实际测试入口调整）
npx tsx --test apps/zcode-cli/packages/adapters/test/git-snapshot-hardening.test.ts
npx tsx --test apps/zcode-cli/packages/core/test/model-anomaly-repeated-result.test.ts
npx tsx --test apps/zcode-cli/packages/core/test/pdf-attachment-page-limit.test.ts
npx tsx --test apps/zcode-cli/packages/dynamic-workflow/test/world-run-authorization.test.ts
```

最低验收：

- [ ] Windows 锁竞争不再因 `EPERM` 直接失败；
- [ ] 自动 git 不执行工作区 `git.exe`、仓库 `fsmonitor`/filter；
- [ ] 日志里 `inputTokens`/`maxOutputTokens` 仍存在，`apiKey`/`password` 仍被脱敏；
- [ ] 空 API Key 显示为“未配置/配置错误”，不是 `unknown`；
- [ ] `uniq src dst` 需要审批；
- [ ] memory 文件写入在 `build` 弹确认、`plan` 拒绝；
- [ ] 23 页 PDF 不再整份发送；
- [ ] 未声明的 `world.run` 命令被拒绝；
- [ ] 系统主题切换后消息内容跟着变色；
- [ ] 打开方式菜单不再因异步结果下移而误点。

## 10. 交付时请输出

请另一个项目在完成后提供：

1. 每项的提交 hash 或 diff 路径；
2. 改动文件列表（按本文 7.x 分组）；
3. 实际执行的验证命令与结果；
4. 未完成项及原因（文件不存在、版本结构不同、测试环境缺失等）；
5. 是否触碰了本文第 2 节的排除范围（应为否）。

## 11. 重要注意事项

- **不要直接 merge 上游**：上游是账号/云服务完整产品，直接 merge 会重新引入 OAuth、Coding Plan、
  远程 server、Bots、语音等依赖。
- **不要只搬 UI**：PDF 页数、workflow 授权、文件锁、memory 权限、`uniq` 都是运行时/安全修复，
  只改 UI 不会生效。
- **不要跳过契约**：PDF 的 `pageCount`、workflow 的 `worldRunCommands`、事件枚举和配置字段
  都是跨包契约；先改 contracts，再改实现。
- **不要用超时兜底同步问题**：文件锁、workflow 授权、菜单防误点都有明确的事实来源，
  不要把 `maxWaitMs`、`UndeclaredWorldRun`、`lastShiftAt` 换成 sleep。
- **测试入口以目标项目为准**：本文给的是本仓库命令；对方项目若用 vitest，把
  `node:test` 断言改写为 `expect`，不要删除行为断言。
- **未验证范围要如实写**：Windows delete-pending、真实 `pdfinfo` 缺失/加密 PDF、
  真实 Gemini/Google Provider 都不在本文范围；不要写“已验证”。

# 草稿预热与模型就绪门禁契约

覆盖「同一 workspace 内从任务切到新任务草稿后立即发送」时的就绪判定与预热会话生命周期。改动前先更新本文件。

对应上游 issue `draft-session-prewarm-legacy/01`。

## 问题

`useDraftModelReadinessGate` 在 gate 未启用（`sessionId !== null`，例如任务 A 视图）时把状态提交为 `"ready"`。
gateKey 只由 `workspaceKey + provider` 组成，从任务 A 切到同 workspace 的同 provider 草稿时 gateKey 不变，
首帧会沿用旧的 `"ready"`：

```
t=0     切到草稿，首帧沿用 "ready" -> agentStartupAllowed=true -> 预热会话 #1 createSession 发出
t≈126   readiness effect 提交 "checking" -> 预热被禁用 -> #1 标记 retiring
t≈157   readiness 复查通过 -> "ready" -> 预热重新启用，但必须等 #1 收口（single-flight）
t≈513   发送按钮已可点；此时没有可用的预热绑定
t≈865   #1 ack -> deleteSession(#1) -> createSession #2
```

根因是「状态没有记录它是在 gate 启用还是禁用时写入的」：disabled 的 ready 不是对当前启用态的检查结果。

## 状态所有者

| 状态                                                     | 所有者                                                                                      | 说明                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| readiness 状态（gateKey / enabled / status / dismissed） | `packages/ui/src/v4/composer/useDraftModelReadinessGate.ts`                                 | 只有 `gateKey` 与 `enabled` 都相同才允许沿用；disabled 时提交的 `"ready"` 只属于 disabled 模式 |
| 预热 generation（创建 / 绑定 / retiring / 清理）         | `packages/ui/src/v4/composer/useDraftSessionPrewarm.ts` 的 `DraftSessionPrewarmCoordinator` | 单一 owner，跨同步重挂保留 single-flight；retiring 的 generation 对外 binding 为 `null`        |
| 发送准入                                                 | `packages/ui/src/v4/SessionPane.tsx` 的 `dispatchSendTextAfterConfig`                       | 有 binding 时复用预热会话；无 binding 时回落 `createSession` / 首帧 fallback，不向用户报错     |

## 规则

1. 状态记录写入时的 `enabled`。只有 `gateKey` 与 `enabled` 都相同才沿用旧状态；从禁用态切到启用态时，
   首帧按启用态初始化：`enabled ? "checking" : "ready"`。
2. 预热只在 `agentStartupAllowed` 为 true（readiness 为 `ready` / `check-failed`）时启用；`checking` 期间不创建。
3. readiness effect 只在 `enabled`、gateKey、service 等依赖变化时提交 `checking` 并复查；
   registry 变更事件直接提交最新结果（不回到 `checking`）。
4. 预热 generation retiring 时对外 binding 为 `null`；`beginPromotion` 的 owner 校验兜底拒绝 stale binding。
5. 无可用 binding 的发送走 createSession fallback，不因预热重建抛错。本规格不引入等待 API：
   等待会新增超时 / abort 面，而当前发送路径没有该调用点。

## 事件顺序（修复后）

```
t=0    任务 A -> 同 workspace 草稿（gateKey 不变，enabled false -> true）
       首帧 effective status = "checking"      <- 不沿用 disabled 的 ready
       agentStartupAllowed = false -> 不创建预热会话
t≈126  effect 提交 "checking" 并 getView()
t≈157  有可用模型 -> "ready" -> 预热 #1 createSession 发出
t≈513  用户发送：binding 尚未就绪 -> 回落 createSession 首发（成功）
       预热 #1 绑定后继续作为草稿预热载体；首发后未使用的代按既有 dispose 规则回收
```

## 验收场景

- 任务 A 视图点「新建任务」进入同 workspace 草稿：首帧为 `checking`，该帧不发出预热 createSession。
- readiness 复查通过：变为 `ready`，预热此后创建；在绑定前点击发送走 createSession fallback，首条消息成功。
- readiness 复查无可用模型：变为 `missing`，显示模型配置横幅，不创建预热，发送返回 blocked。
- 同 workspace 草稿 A → 草稿 B（gate 始终启用、gateKey 不变）：沿用 `ready`，不闪 `checking`（registry 事实未变）。
- workspace 或 provider 改变：gateKey 变化，首帧为 `checking`。
- 预热因 runtime invalidation 重建：binding 为 `null`，发送回落实建，不改变预热 single-flight 与清理顺序。

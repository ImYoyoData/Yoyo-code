# 模型重试等待与准入冷却契约

本规格覆盖「主代理（observer）重试时，等待要不要看治理器桶里别人收到的 Retry-After 冷却」。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445`（v4.0.0）里 `retryDelayWithAdmissionCooldown` / `retryCooldownMs` 一组修复。

## 问题

主代理走治理器的 `observer()`：`tryAcquire` 总命中、不看冷却——用户自己的对话不该排在 workflow 流量后面。这一条是对的。

但**重试**不是首次请求。主代理撞 429 后按本地退避 2s、4s、8s… 重发，而同一 provider/model 桶里刚有请求（别的会话、子代理、workflow、工具侧请求）收到了 `Retry-After` 冷却。冷却期里重发几乎必然再撞 429，把重试预算烧光。

上游实测（3.17.x）：**「10 次重试用完」的段 94% 来自主循环**。

## 现有状态所有者

| 状态 | 所有者 | 说明 |
| --- | --- | --- |
| 冷却截止时间 | `packages/dynamic-workflow/src/engine/concurrency.ts` 的 `ConcurrencyController.cooldownUntil` | 由 `throttled()` 写入，`snapshot()` 暴露；`observe(now)` 做空闲重置，**不能**在只读路径上调用 |
| 冷却写入者 | `packages/bootstrap/src/app/workflow-concurrency-governor.ts` 的 `mintTicket` | runner 把 `model_retry_scheduled` / `model_request_failed` 投递给 ticket，限流原因写入冷却 |
| 桶的时钟 | 治理器的 `now` 注入项 | `retryCooldownMs` 必须用同一个时钟算剩余时间 |
| 重试等待 | `packages/adapters/src/model/runner-retry.ts` | 本规格新增的合并函数是唯一入口 |

## 规则

1. **读冷却不改变冷却。** `ModelRequestAdmission` 增加可选方法 `retryCooldownMs({ model }): number | undefined`，只读 `bucket.controller.snapshot().cooldownUntil`，返回「剩余毫秒」；**不得**调用 `observe()` 或其他会推进空闲重置的路径。
2. **只有 observer 实现它。** 排队准入（workflow driver）已经在 `acquire` 里等冷却，不再叠加；端口不实现该方法时读到 0。
3. **等待取 max(本地退避, 剩余冷却)，冷却封顶 5 分钟。** 冷却只让等待变长，绝不缩短。本地退避本身已有抖动，冷却没有拉长等待时不再叠加抖动。
4. **off-peak 排队等待不叠加冷却。** 那是服务端自己的排队协议，等待就是 `offPeak.delayMs`。
5. **三处重试点共用同一个函数**：`runner-generate`、`runner-stream` 外层、`runner-stream` 的 SSE error chunk 重试；空响应重试（`empty-completion-retry`）同样并入。
6. **日志能区分「退避」与「等冷却」。** 冷却生效时 `model.retry.delay.resolved` 额外记 `admissionCooldownMs` 与 `backoffMs`；没生效时保持原样，不改变既有日志字段。
7. **票据在退避前归还**（既有行为），冷却读取发生在归还之后、`sleep` 之前。

## 事件顺序

```
attempt N ──请求──▶ 429 (Retry-After: 120s)
                    │
                    ├─ publish model_retry_scheduled{reason: rate_limited, retryAfterMs}
                    │        └─▶ ticket.publish ──▶ controller.throttled(now, ..., 120s)
                    │                                  └─▶ cooldownUntil = now + 120s（全桶可见）
                    ├─ admission.release()
                    ├─ delayMs = max(本地退避, retryCooldownMs(now))
                    └─ sleep(delayMs) ──▶ attempt N+1
```

## 验收场景

- 桶冷却剩余 90s、本地退避 4s → 等待 90s（不被截断、不被本地退避覆盖）。
- 桶冷却剩余 90s、本地退避因为 `Retry-After` 已是 120s → 等待 120s（取大者）。
- 冷却剩余 10 分钟 → 等待封顶 5 分钟。
- 端口不实现 `retryCooldownMs`、返回 0 / 负数 / NaN → 等待等于本地退避，逐字不变。
- off-peak 排队态 → 等待等于 `offPeak.delayMs`，不读冷却。
- 冷却生效时日志带 `admissionCooldownMs` 与 `backoffMs`；不生效时日志字段集合不变。

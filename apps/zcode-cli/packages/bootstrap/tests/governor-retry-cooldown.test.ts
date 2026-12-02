import assert from "node:assert/strict";
import test from "node:test";
import type {
  ModelNetworkStatusEvent,
  ModelRequestTarget,
  ModelTransportKind,
} from "@zcode/contracts";
import { __createWorkflowConcurrencyGovernorForTest } from "../src/app/workflow-concurrency-governor.js";

// 规格：docs/model-retry-admission-cooldown-spec.md。
// observer（主代理）的 retryCooldownMs 只能读、不能推进空闲重置；冷却来自同桶别的请求。

const TARGET: ModelRequestTarget = { providerId: "provider-a", modelId: "model-a" };
const TRANSPORT: ModelTransportKind = "http";

function statusBase(attempt = 1) {
  return {
    attempt,
    maxAttempts: 10,
    modelId: TARGET.modelId as never,
    providerId: TARGET.providerId as never,
    requestId: "request-1",
    timestamp: new Date(0).toISOString(),
    traceId: "trace-1" as never,
    transport: TRANSPORT,
  };
}

function retryScheduled(reason: "rate_limited" | "server_error", retryAfterMs?: number) {
  return {
    ...statusBase(),
    delayMs: retryAfterMs ?? 1_000,
    message: reason,
    nextAttempt: 2,
    reason,
    type: "model_retry_scheduled",
    ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
  } satisfies ModelNetworkStatusEvent;
}

function createGovernor(now: () => number) {
  return __createWorkflowConcurrencyGovernorForTest({
    ceiling: 4,
    now,
    schedule: () => () => {},
  });
}

test("observer 首次请求不看冷却，但能从冷却读出剩余时间", () => {
  let nowMs = 1_000_000;
  const governor = createGovernor(() => nowMs);
  const admission = governor.observer();

  // 同桶的 workflow 请求撞 429，Retry-After 120s → 桶进入冷却。
  const ticket = governor.tryAdmit("run-1", "provider-a/model-a")!;
  ticket.publish(retryScheduled("rate_limited", 120_000));

  assert.equal(admission.retryCooldownMs?.({ model: TARGET }), 120_000);

  // 时间过去 30s：剩余 90s。
  nowMs += 30_000;
  assert.equal(admission.retryCooldownMs?.({ model: TARGET }), 90_000);

  // 冷却到期后读到 0。
  nowMs += 90_000;
  assert.equal(admission.retryCooldownMs?.({ model: TARGET }), 0);
});

test("observer 的 tryAcquire 在冷却期里仍然立刻命中（首次请求不被冷却阻塞）", () => {
  const governor = createGovernor(() => 1_000_000);
  const admission = governor.observer();
  const ticket = governor.tryAdmit("run-1", "provider-a/model-a")!;
  ticket.publish(retryScheduled("rate_limited", 120_000));

  const observerTicket = admission.tryAcquire?.({ model: TARGET });
  assert.ok(observerTicket, "observer 首次请求必须立刻拿到票据");
});

test("读冷却不推进空闲重置：多次读取后冷却不变", () => {
  let nowMs = 5_000_000;
  const governor = createGovernor(() => nowMs);
  const admission = governor.observer();
  governor.tryAdmit("run-1", "provider-a/model-a")!.publish(retryScheduled("rate_limited", 60_000));

  const reads = Array.from({ length: 5 }, () => admission.retryCooldownMs?.({ model: TARGET }));
  assert.deepEqual(reads, [60_000, 60_000, 60_000, 60_000, 60_000]);
});

test("没有桶的 key 读到 0", () => {
  const governor = createGovernor(() => Date.now());
  const admission = governor.observer();
  assert.equal(
    admission.retryCooldownMs?.({ model: { providerId: "other", modelId: "other" } }),
    0,
  );
});

test("非限流的瞬态失败不产生冷却", () => {
  const governor = createGovernor(() => 1_000_000);
  const admission = governor.observer();
  governor.tryAdmit("run-1", "provider-a/model-a")!.publish(retryScheduled("server_error"));

  assert.equal(admission.retryCooldownMs?.({ model: TARGET }), 0);
});

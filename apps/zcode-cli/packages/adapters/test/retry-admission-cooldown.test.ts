import assert from "node:assert/strict";
import test from "node:test";
import type { ModelRequestAdmission } from "@zcode/contracts";
import { readAdmissionRetryCooldownMs } from "../src/model/request-admission.js";
import {
  applyAdmissionRetryCooldown,
  retryDelayWithAdmissionCooldown,
} from "../src/model/runner-retry.js";

// 规格：docs/model-retry-admission-cooldown-spec.md。

const STATUS = { providerId: "provider-a", modelId: "model-a" } as const;
const TARGET = { providerId: "provider-a", modelId: "model-a" };

function admissionWithCooldown(cooldownMs: number | undefined): ModelRequestAdmission {
  return {
    acquire: () => Promise.reject(new Error("not used")),
    retryCooldownMs: () => cooldownMs,
  };
}

test("冷却只让等待变长，不会缩短本地退避", () => {
  assert.equal(applyAdmissionRetryCooldown(4_000, 90_000), 90_000);
  assert.equal(applyAdmissionRetryCooldown(120_000, 90_000), 120_000);
});

test("冷却封顶 5 分钟，本地退避不受封顶影响", () => {
  assert.equal(applyAdmissionRetryCooldown(4_000, 10 * 60_000), 5 * 60_000);
  assert.equal(applyAdmissionRetryCooldown(10 * 60_000, 4_000), 10 * 60_000);
});

test("端口不实现 retryCooldownMs、或返回 0 / 负数 / NaN 时读到 0", () => {
  const noMethod: ModelRequestAdmission = { acquire: () => Promise.reject(new Error("x")) };
  assert.equal(readAdmissionRetryCooldownMs(undefined, TARGET), 0);
  assert.equal(readAdmissionRetryCooldownMs(noMethod, TARGET), 0);
  assert.equal(readAdmissionRetryCooldownMs(admissionWithCooldown(0), TARGET), 0);
  assert.equal(readAdmissionRetryCooldownMs(admissionWithCooldown(-5), TARGET), 0);
  assert.equal(readAdmissionRetryCooldownMs(admissionWithCooldown(Number.NaN), TARGET), 0);
});

test("冷却按 provider/model 键读取", () => {
  let seen: { providerId: string; modelId: string } | undefined;
  const admission: ModelRequestAdmission = {
    acquire: () => Promise.reject(new Error("not used")),
    retryCooldownMs: ({ model }) => {
      seen = model;
      return 1_000;
    },
  };
  readAdmissionRetryCooldownMs(admission, TARGET);

  assert.deepEqual(seen, TARGET);
});

test("有冷却时等待取冷却 + 正向抖动，不早于冷却且不超过 5 分钟", () => {
  for (let i = 0; i < 50; i += 1) {
    const result = retryDelayWithAdmissionCooldown({
      admission: admissionWithCooldown(90_000),
      backoffMs: 4_000,
      jitter: true,
      statusContext: STATUS,
    });
    assert.equal(result.admissionCooldownMs, 90_000);
    assert.equal(result.backoffMs, 4_000);
    // 抖动档：最多 90s 的 20% = 18s，且不超过 5s。
    assert.ok(result.delayMs >= 90_000);
    assert.ok(result.delayMs <= 95_000);
  }
});

test("冷却没有拉长等待时，等待就是本地退避，不叠加抖动", () => {
  const result = retryDelayWithAdmissionCooldown({
    admission: admissionWithCooldown(0),
    backoffMs: 7_000,
    jitter: true,
    statusContext: STATUS,
  });

  assert.equal(result.admissionCooldownMs, 0);
  assert.equal(result.delayMs, 7_000);
});

test("端口缺席时等待等于本地退避（逐字不变）", () => {
  const result = retryDelayWithAdmissionCooldown({
    backoffMs: 3_000,
    jitter: true,
    statusContext: STATUS,
  });

  assert.equal(result.admissionCooldownMs, 0);
  assert.equal(result.delayMs, 3_000);
});

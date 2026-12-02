import assert from "node:assert/strict";
import test from "node:test";
import { resolveEffectiveDraftModelReadinessState } from "../src/v4/composer/useDraftModelReadinessGate.js";

const GATE_KEY = "D:\\work\\project\u0000zcode";
type GateState = Parameters<typeof resolveEffectiveDraftModelReadinessState>[0];

function state(overrides: Partial<GateState>): GateState {
  return { gateKey: GATE_KEY, enabled: true, status: "ready", dismissed: false, ...overrides };
}

test("gate 未启用时的 ready 不沿用到启用态：首帧回到 checking（回归）", () => {
  // 任务 A 视图（enabled=false）提交的 ready 不是对草稿启用态的检查结果；
  // 同 workspace 切草稿时 gateKey 不变，旧实现会沿用 ready 并误启动预热。
  const disabledReady = state({ enabled: false, status: "ready" });
  const effective = resolveEffectiveDraftModelReadinessState(disabledReady, GATE_KEY, true);
  assert.equal(effective.enabled, true);
  assert.equal(effective.status, "checking");
  assert.equal(effective.dismissed, false);
});

test("gate 始终启用且 gateKey 不变时沿用已确认状态", () => {
  const ready = state({ status: "ready" });
  assert.equal(resolveEffectiveDraftModelReadinessState(ready, GATE_KEY, true), ready);

  const missing = state({ status: "missing", dismissed: true });
  assert.equal(resolveEffectiveDraftModelReadinessState(missing, GATE_KEY, true), missing);
});

test("workspace/provider（gateKey）变化时首帧重新检查", () => {
  const ready = state({ status: "ready" });
  const effective = resolveEffectiveDraftModelReadinessState(
    ready,
    "D:\\work\\other\u0000zcode",
    true,
  );
  assert.equal(effective.status, "checking");
  assert.equal(effective.gateKey, "D:\\work\\other\u0000zcode");
});

test("非 zcode provider 下不启用 gate：首帧 ready，且 disabled 状态的 dismissed 不跨模式泄漏", () => {
  const effective = resolveEffectiveDraftModelReadinessState(state({}), GATE_KEY, false);
  assert.equal(effective.status, "ready");
  assert.equal(effective.enabled, false);
  assert.equal(effective.dismissed, false);
});

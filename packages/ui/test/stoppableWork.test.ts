import assert from "node:assert/strict";
import { test } from "node:test";
import { canShowStopControl } from "../src/v4/stoppableWork.js";

test("唯一控制身份 + 宿主回调齐全时才显示停止入口", () => {
  assert.equal(canShowStopControl({ controlWorkId: "work-1" }, true), true);
});

test("没有控制身份时不显示（无法确定要停哪个任务）", () => {
  assert.equal(canShowStopControl({ controlWorkId: undefined }, true), false);
  assert.equal(canShowStopControl({}, true), false);
  // 空串同样不构成身份，避免用空 workId 驱动一次无效取消。
  assert.equal(canShowStopControl({ controlWorkId: "" }, true), false);
});

test("宿主没有取消回调时不显示", () => {
  assert.equal(canShowStopControl({ controlWorkId: "work-1" }, false), false);
});

test("cancellable 显式为 false 时不显示；缺省按可停处理", () => {
  assert.equal(canShowStopControl({ controlWorkId: "work-1", cancellable: false }, true), false);
  assert.equal(canShowStopControl({ controlWorkId: "work-1", cancellable: true }, true), true);
  // 缺省（undefined）不等于不可停：能停而不给按钮比反过来更糟。
  assert.equal(canShowStopControl({ controlWorkId: "work-1", cancellable: undefined }, true), true);
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  detectRepeatedToolResultWarnings,
  type SettledToolCallForAnomaly,
} from "../src/runtime/helpers/model-anomaly.js";
import { uniqCommandIsDangerous } from "../src/tool/handlers/bash-readonly-policy-callbacks.js";

// 回归：上游 4.2.0 的「uniq 输出参数」与「相同调用拿到相同结果」两条修复。
// 规格见 apps/zcode-cli/docs/bash-tool-ast-permission-semantics.md 与
// apps/zcode-cli/docs/design/v2/loop/model-anomaly-fallbacks.md §4.3。

describe("uniq 只读策略", () => {
  it("允许标准输入、计数与单个输入文件", () => {
    assert.equal(uniqCommandIsDangerous("uniq", []), false);
    assert.equal(uniqCommandIsDangerous("uniq -c a.txt", ["-c", "a.txt"]), false);
    assert.equal(uniqCommandIsDangerous("uniq -f 1 a.txt", ["-f", "1", "a.txt"]), false);
  });

  it("第二个位置参数是输出文件，必须视为写入", () => {
    assert.equal(uniqCommandIsDangerous("uniq src dst", ["src", "dst"]), true);
  });

  it("首个位置参数之后不再接受选项，防止 BSD 把选项当输出文件", () => {
    assert.equal(uniqCommandIsDangerous("uniq a.txt -c", ["a.txt", "-c"]), true);
    assert.equal(uniqCommandIsDangerous("uniq a.txt -c b.txt", ["a.txt", "-c", "b.txt"]), true);
  });

  it("未知选项由通用参数表拒绝，回调本身不重复判定", () => {
    assert.equal(uniqCommandIsDangerous("uniq --unknown", ["--unknown"]), false);
    assert.equal(uniqCommandIsDangerous("uniq -f", ["-f"]), true);
    assert.equal(uniqCommandIsDangerous("uniq -f x a.txt", ["-f", "x", "a.txt"]), true);
  });
});

describe("相同调用拿到相同结果提醒", () => {
  const call = (toolCallId: string, toolName = "Read"): SettledToolCallForAnomaly => ({
    toolCallId,
    toolName,
    input: { file_path: "a.txt" },
    resultContent: "same result",
  });

  it("跨两个工具批次重复时提醒一次，同一键不重复提醒", () => {
    const state = { anomalyWarningsInjected: 0 } as Parameters<
      typeof detectRepeatedToolResultWarnings
    >[1];
    const first = detectRepeatedToolResultWarnings([call("1")], state, {
      repeatedToolResultWarningThreshold: 2,
      maxBudgetWarningsPerTurn: 3,
    });
    assert.equal(first.length, 0);

    const second = detectRepeatedToolResultWarnings([call("2")], state, {
      repeatedToolResultWarningThreshold: 2,
      maxBudgetWarningsPerTurn: 3,
    });
    assert.equal(second.length, 1);
    assert.equal(second[0]?.warningInjected, true);

    const third = detectRepeatedToolResultWarnings([call("3")], state, {
      repeatedToolResultWarningThreshold: 2,
      maxBudgetWarningsPerTurn: 3,
    });
    assert.equal(third.length, 0);
  });

  it("结果不同不触发；轮询类工具豁免", () => {
    const state = { anomalyWarningsInjected: 0 } as Parameters<
      typeof detectRepeatedToolResultWarnings
    >[1];
    detectRepeatedToolResultWarnings([call("1")], state, {
      repeatedToolResultWarningThreshold: 2,
      maxBudgetWarningsPerTurn: 3,
    });
    const different = detectRepeatedToolResultWarnings(
      [{ ...call("2"), resultContent: "different" }],
      state,
      { repeatedToolResultWarningThreshold: 2, maxBudgetWarningsPerTurn: 3 },
    );
    assert.equal(different.length, 0);

    const pollState = { anomalyWarningsInjected: 0 } as Parameters<
      typeof detectRepeatedToolResultWarnings
    >[1];
    const pollWarnings = detectRepeatedToolResultWarnings([call("1", "TaskOutput")], pollState, {
      repeatedToolResultWarningThreshold: 1,
      maxBudgetWarningsPerTurn: 3,
    });
    assert.equal(pollWarnings.length, 0);
  });
});

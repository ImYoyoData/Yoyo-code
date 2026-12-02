import assert from "node:assert/strict";
import test from "node:test";
import { CoreErrorType, createCoreError } from "@zcode/contracts";
import { createErrorResult } from "../src/tool/executor/errors.js";

// 规格：docs/tool-handler-error-envelope-spec.md。

const TOOL_CALL = { id: "call-1", name: "TaskStop", input: {} } as never;

function modelContentOf(error: Error): string | undefined {
  return createErrorResult(TOOL_CALL, error).modelContent;
}

test("可恢复的 ToolExecutionFailed 带上 tool_use_error 信封", () => {
  const content = modelContentOf(
    createCoreError(CoreErrorType.ToolExecutionFailed, "No task found with ID: task_9", {
      context: { toolName: "TaskStop" },
      recoverable: true,
    }),
  );

  assert.equal(content, "<tool_use_error>No task found with ID: task_9</tool_use_error>");
});

test("配置类错误不带信封", () => {
  const content = modelContentOf(
    createCoreError(CoreErrorType.ConfigurationError, "Background task control is not configured", {
      recoverable: false,
    }),
  );

  assert.equal(content, undefined);
});

test("不可恢复的 ToolExecutionFailed 不带信封", () => {
  const content = modelContentOf(
    createCoreError(CoreErrorType.ToolExecutionFailed, "fatal", { recoverable: false }),
  );

  assert.equal(content, undefined);
});

test("已有 toolHandlerFailure 的错误只包装一次", () => {
  const error = createCoreError(CoreErrorType.ToolExecutionFailed, "outer message", {
    context: {
      toolHandlerFailure: { errorCode: 2, message: "inner message", result: false },
    },
    recoverable: true,
  });

  assert.equal(modelContentOf(error), "<tool_use_error>inner message</tool_use_error>");
});

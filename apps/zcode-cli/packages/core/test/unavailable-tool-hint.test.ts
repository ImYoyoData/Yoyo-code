import assert from "node:assert/strict";
import test from "node:test";
import { describeUnavailableTool } from "../src/tool/executor/unavailable-tool-hint.js";
import type { ToolRegistry } from "../src/tool/registry.js";

// 规格：docs/tool-call-shape-recovery-spec.md「未知 / 不可用工具的后缀」。

function registryWith(names: readonly string[]): ToolRegistry {
  const set = new Set(names);
  return {
    get: () => undefined,
    has: (name) => set.has(name),
    list: () => [...names],
  } as unknown as ToolRegistry;
}

test("Grep 不可用但 Bash 可用时提示改用 Bash grep", () => {
  const hint = describeUnavailableTool(registryWith(["Bash"]), "Grep", "main");
  assert.match(hint, /search file contents with `grep` via the Bash tool/);
});

test("Glob 不可用但 Bash 可用时提示改用 Bash find", () => {
  const hint = describeUnavailableTool(registryWith(["Bash"]), "Glob", "main");
  assert.match(hint, /find files with `find` via the Bash tool/);
});

test("Grep/Glob 与 Bash 都不可用时说明本会话禁用", () => {
  assert.equal(
    describeUnavailableTool(registryWith([]), "Grep", "main"),
    ". Grep is disabled for this session.",
  );
});

test("子代理里调用内置工具说明在子代理中不可用", () => {
  const hint = describeUnavailableTool(registryWith(["Bash"]), "Agent", "subagent");
  assert.match(hint, /not available inside subagents/);
});

test("主代理里调用未挂载的内置工具说明不在本会话工具面", () => {
  const hint = describeUnavailableTool(registryWith(["Bash"]), "WebSearch", "main");
  assert.match(hint, /not among the tools available here/);
});

test("大小写写错且存在唯一匹配时给出正确名字", () => {
  const hint = describeUnavailableTool(registryWith(["Read", "Bash"]), "read", "main");
  assert.equal(hint, ". Tool names are case-sensitive: call Read instead.");
});

test("没有可给的建议时返回空串", () => {
  assert.equal(describeUnavailableTool(registryWith(["Bash"]), "totallyUnknown", "main"), "");
  // 多个大小写匹配时不猜。
  assert.equal(describeUnavailableTool(registryWith(["Read", "READ"]), "read", "main"), "");
});

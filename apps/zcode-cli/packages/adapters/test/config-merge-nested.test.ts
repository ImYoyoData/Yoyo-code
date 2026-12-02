import assert from "node:assert/strict";
import test from "node:test";
import { ConfigScope, type RuntimeConfigPatch } from "@zcode/contracts";
import { createPrioritizedConfig, mergeConfigs } from "../src/config/config-merger.js";

// 回归：Object.assign 之后再展开 result.X 会以本层值为底，低优先级层的嵌套键丢失。
// 这些字段（ui/skills/logging/...）应按键合并；permission 仍整层替换（已知行为，锁住）。

test("ui 按键合并：用户层 theme 与项目层 locale 都保留", () => {
  const user = createPrioritizedConfig({ ui: { theme: "dark" } }, ConfigScope.User);
  const project = createPrioritizedConfig({ ui: { locale: "zh-CN" } }, ConfigScope.Project);

  const merged = mergeConfigs(user, project);

  assert.deepEqual(merged.ui, { theme: "dark", locale: "zh-CN" });
});

test("ui 同名键项目层覆盖用户层", () => {
  const user = createPrioritizedConfig({ ui: { theme: "dark", locale: "en-US" } }, ConfigScope.User);
  const project = createPrioritizedConfig({ ui: { theme: "light" } }, ConfigScope.Project);

  const merged = mergeConfigs(user, project);

  assert.equal(merged.ui?.theme, "light");
  assert.equal(merged.ui?.locale, "en-US");
});

test("其余按键合并字段同样保留低优先级层", () => {
  const user = createPrioritizedConfig(
    {
      features: { compact: false, rewind: false },
      logging: { level: "debug" },
      skills: { enabled: false, metadataBudget: 1000 },
    } as RuntimeConfigPatch,
    ConfigScope.User,
  );
  const project = createPrioritizedConfig(
    {
      features: { mcp: false },
      logging: { format: "json" },
      skills: { includeInstructions: false },
    } as RuntimeConfigPatch,
    ConfigScope.Project,
  );

  const merged = mergeConfigs(user, project);

  assert.equal(merged.features?.compact, false);
  assert.equal(merged.features?.mcp, false);
  assert.equal(merged.logging?.level, "debug");
  assert.equal(merged.logging?.format, "json");
  assert.equal(merged.skills?.enabled, false);
  assert.equal(merged.skills?.includeInstructions, false);
  assert.equal(merged.skills?.metadataBudget, 1000);
});

test("permission 按方向合并：放宽类只认高层，mode 回落到低层", () => {
  const user = createPrioritizedConfig(
    { permission: { mode: "build", allowedTools: ["Read"] } },
    ConfigScope.User,
  );
  const project = createPrioritizedConfig(
    { permission: { autoApproveHighRisk: true } },
    ConfigScope.Project,
  );

  const merged = mergeConfigs(user, project);

  // 放宽类字段不继承低层；mode 由高层缺失时回落。
  assert.equal(merged.permission?.autoApproveHighRisk, true);
  assert.equal(merged.permission?.mode, "build");
  assert.equal(merged.permission?.allowedTools, undefined);
});

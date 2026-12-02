import assert from "node:assert/strict";
import test from "node:test";
import { ConfigScope, type RuntimeConfigPatch } from "@zcode/contracts";
import { createPrioritizedConfig, mergeConfigs } from "../src/config/config-merger.js";

// 规格：docs/config-nested-merge-security-spec.md。

function merge(user: RuntimeConfigPatch, cli: RuntimeConfigPatch) {
  return mergeConfigs(
    createPrioritizedConfig(user, ConfigScope.User),
    createPrioritizedConfig(cli, ConfigScope.Cli),
  );
}

test("会话传入 mode 不会冲掉用户写的 disallowedTools", () => {
  const merged = merge(
    { permission: { disallowedTools: ["Bash"] } },
    { permission: { mode: "build" } },
  );

  assert.deepEqual(merged.permission?.disallowedTools, ["Bash"]);
  assert.equal(merged.permission?.mode, "build");
});

test("disallowedTools 跨层取并集并去重", () => {
  const merged = merge(
    { permission: { disallowedTools: ["Bash", "Write"] } },
    { permission: { disallowedTools: ["Write", "Edit"] } },
  );

  assert.deepEqual(merged.permission?.disallowedTools, ["Bash", "Write", "Edit"]);
});

test("放宽类字段只认最高优先级层，不从低层继承", () => {
  const merged = merge(
    { permission: { autoApproveHighRisk: true, allowedTools: ["Bash"] } },
    { permission: { mode: "build" } },
  );

  assert.equal(merged.permission?.autoApproveHighRisk, undefined);
  assert.equal(merged.permission?.allowedTools, undefined);
});

test("最高层显式声明的放宽字段生效", () => {
  const merged = merge(
    { permission: { mode: "build" } },
    { permission: { autoApproveHighRisk: true } },
  );

  assert.equal(merged.permission?.autoApproveHighRisk, true);
});

test("mode 缺失时回落到用户配置", () => {
  const merged = merge({ permission: { mode: "plan" } }, { permission: { disabledTools: [] } as never });

  assert.equal(merged.permission?.mode, "plan");
});

test("network 按键合并，用户代理与最高层超时都保留", () => {
  const merged = merge(
    { network: { httpProxy: "http://127.0.0.1:7890" } },
    { network: { timeout: 30_000 } },
  );

  assert.equal(merged.network?.httpProxy, "http://127.0.0.1:7890");
  assert.equal(merged.network?.timeout, 30_000);
});

test("storage 按键合并，用户目录不被最高层覆盖", () => {
  const merged = merge({ storage: { dir: "D:\\data" } }, { storage: { sessionDbPath: "x.db" } });

  assert.equal(merged.storage?.dir, "D:\\data");
  assert.equal(merged.storage?.sessionDbPath, "x.db");
});

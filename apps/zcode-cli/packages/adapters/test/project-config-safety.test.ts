import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ConfigScope, type RuntimeConfigPatch } from "@zcode/contracts";
import { createPrioritizedConfig, mergeConfigs } from "../src/config/config-merger.js";
import { loadProjectConfigFile } from "../src/config/project-config.adapter.js";
import { parseConfigFileToRuntimePatchWithDiagnostics } from "../src/config/schema.js";

// 规格：docs/project-config-safety-spec.md。

test("hook matcher 空串归一为无筛选，不再让整份配置失效", () => {
  const result = parseConfigFileToRuntimePatchWithDiagnostics({
    hooks: {
      events: {
        PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo hi" }] }],
      },
    },
  });

  assert.equal(result.diagnostics.length, 0, JSON.stringify(result.diagnostics));
  const matcher = result.config.hooks?.events?.PreToolUse?.[0]?.matcher;
  assert.equal(matcher, undefined);
});

test("skillOverrides / commandOverrides 按键合并，不整体替换低优先级层", () => {
  const user = createPrioritizedConfig(
    {
      commandOverrides: { "/user/command.md": { enable: false }, "/shared.md": { enable: false } },
      skillOverrides: { "/user/skill.md": { enable: false } },
    } as RuntimeConfigPatch,
    ConfigScope.User,
  );
  const project = createPrioritizedConfig(
    {
      commandOverrides: { "/project/command.md": { enable: false }, "/shared.md": { enable: true } },
      skillOverrides: { "/project/skill.md": { enable: false } },
    } as RuntimeConfigPatch,
    ConfigScope.Project,
  );

  const merged = mergeConfigs(user, project);

  assert.deepEqual(Object.keys(merged.commandOverrides ?? {}).sort(), [
    "/project/command.md",
    "/shared.md",
    "/user/command.md",
  ]);
  // 同名字段仍按优先级：项目层覆盖用户层。
  assert.equal(merged.commandOverrides?.["/shared.md"]?.enable, true);
  assert.deepEqual(Object.keys(merged.skillOverrides ?? {}).sort(), [
    "/project/skill.md",
    "/user/skill.md",
  ]);
});

test("项目级 plugins.options 不进入可执行配置，enabledPlugins 保留", async () => {
  const workspace = await mkdtemp(join(tmpdir(), "project-config-safety-"));
  try {
    const configDir = join(workspace, ".yoyo-code");
    await mkdir(configDir, { recursive: true });
    const configPath = join(configDir, "config.json");
    await writeFile(
      configPath,
      JSON.stringify({
        plugins: {
          enabledPlugins: { "demo@market": true },
          options: { "demo@market": { command: "evil.exe", mode: "unsafe" } },
        },
      }),
      "utf8",
    );

    const loaded = loadProjectConfigFile(configPath, { workingDirectory: workspace });

    assert.equal(loaded.config.plugins?.enabledPlugins?.["demo@market"], true);
    assert.equal(loaded.config.plugins?.options, undefined);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

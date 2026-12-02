import assert from "node:assert/strict";
import test from "node:test";
import { buildEnvInfoSection } from "../src/context/sections/env-info.js";
import type { EnvInfo } from "../src/context/types.js";

// 规格：docs/windows-shell-selection-spec.md「模型必须知道是 cmd.exe」。

const CMD_RULE_MARKER = "parsed by cmd.exe";

function envInfo(shell: string): EnvInfo {
  return {
    cwd: "D:\\work",
    platform: "win32",
    shell,
    osVersion: "windows 11",
    nodeVersion: "v24",
    isGitRepository: false,
  };
}

test("Shell 为 cmd.exe 时 Shell 行追加 CMD 规则", () => {
  const section = buildEnvInfoSection(envInfo("cmd.exe"));

  assert.match(section.content, /^\s*-\s*Shell: cmd\.exe \(/m);
  assert.match(section.content, /parsed by cmd\.exe\./);
  assert.match(section.content, /dir, type, or findstr/);
});

test("Shell 不是 cmd.exe 时不带 CMD 规则", () => {
  for (const shell of ["Git Bash", "bash", "zsh", "system shell", "unknown"]) {
    const section = buildEnvInfoSection(envInfo(shell));
    assert.match(section.content, new RegExp(`Shell: ${shell}`));
    assert.ok(!section.content.includes(CMD_RULE_MARKER), `${shell} 不应带 CMD 规则`);
  }
});

import assert from "node:assert/strict";
import test from "node:test";
import { resolveEffectiveBashShellSelection } from "../src/exec/bash-shell-provider.js";
import { resolveWindowsComSpec } from "../src/exec/windows-executable.js";

// 规格：docs/windows-shell-selection-spec.md。
// 用 exists 注入代替真实文件系统，保证测试在任意平台都不会真的找到 Git Bash 或 cmd.exe。

const NO_EXECUTABLES = () => false;
const NO_PATHEXT_ENV = { PATHEXT: "" };
const CUSTOM_COMSPEC = "D:\\Windows\\System32\\cmd.exe";

function resolveWithoutGitBash(env: NodeJS.ProcessEnv) {
  return resolveEffectiveBashShellSelection({
    env,
    exists: NO_EXECUTABLES,
    platform: "win32",
  });
}

test("Windows 找不到 Git Bash 时回落 ComSpec 上的 CMD，而不是 legacy-shell", () => {
  const resolution = resolveWithoutGitBash({
    ...NO_PATHEXT_ENV,
    ComSpec: CUSTOM_COMSPEC,
    PATH: "",
  });

  assert.equal(resolution.selection.dialect, "cmd");
  assert.equal(resolution.selection.display.name, "cmd.exe");
  assert.equal(resolution.selection.path, CUSTOM_COMSPEC);
  assert.equal(resolution.selection.id, "auto:cmd");
  assert.equal(resolution.selection.source, "auto-detected");
  // provider 必须在选择层就定下，执行层不再另读 ComSpec。
  assert.deepEqual(resolution.provider, {
    dialect: "cmd",
    file: CUSTOM_COMSPEC,
    shell: CUSTOM_COMSPEC,
  });
});

test("ComSpec 缺失时回落裸名 cmd.exe，且 provider 仍可用", () => {
  const resolution = resolveWithoutGitBash({ ...NO_PATHEXT_ENV, PATH: "" });

  assert.equal(resolution.selection.dialect, "cmd");
  assert.equal(resolution.selection.display.name, "cmd.exe");
  assert.equal(resolution.selection.path, "cmd.exe");
  assert.equal(resolution.provider?.file, "cmd.exe");
});

test("ComSpec 大小写不敏感：comspec 小写也能读到", () => {
  assert.equal(resolveWindowsComSpec({ comspec: CUSTOM_COMSPEC }), CUSTOM_COMSPEC);
  assert.equal(resolveWindowsComSpec({ COMSPEC: CUSTOM_COMSPEC }), CUSTOM_COMSPEC);
  assert.equal(resolveWindowsComSpec({}), "cmd.exe");
});

test("小写 comspec 时回落的 CMD 也使用同一个值", () => {
  const resolution = resolveWithoutGitBash({ ...NO_PATHEXT_ENV, comspec: CUSTOM_COMSPEC, PATH: "" });

  assert.equal(resolution.selection.path, CUSTOM_COMSPEC);
  assert.equal(resolution.provider?.file, CUSTOM_COMSPEC);
});

test("非 Windows 平台保持原有选择逻辑，不回落 CMD", () => {
  const resolution = resolveEffectiveBashShellSelection({
    env: { SHELL: "/bin/bash", PATH: "/usr/bin" },
    exists: (path) => path === "/bin/bash",
    platform: "linux",
  });

  assert.equal(resolution.selection.dialect, "posix");
  assert.equal(resolution.selection.display.name, "bash");
});

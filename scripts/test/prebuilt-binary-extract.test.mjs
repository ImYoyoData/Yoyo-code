// 回归：Windows 上 zip 解压必须走系统 bsdtar，不能用 PowerShell Expand-Archive。
//
// 根因：PowerShell 7 的 Archive 模块对 -Force 走 ZipFileExtensions.ExtractToDirectory
// 三参数重载，该重载在 CI 的 PS7 上不存在，抛 MethodCountCouldNotFindBest，Windows
// 发布构建整条失败。规格：docs/prebuilt-binary-extract-spec.md。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const SCRIPT_PATH = join(import.meta.dirname, "..", "prebuilt-binary-extract.mjs");

test("Windows zip 分支调用 System32 下的 bsdtar，而不是 PowerShell", () => {
  const source = readFileSync(SCRIPT_PATH, "utf8");

  assert.ok(
    source.includes('"System32", "tar.exe"'),
    "应通过 System32/tar.exe 解压 zip（bsdtar 支持 zip，且与 PowerShell 版本无关）",
  );
  // 注释里提到 Expand-Archive 是说明根因，断言只禁止它出现在可执行代码里。
  assert.ok(
    !/runCommand\(\s*["']powershell/i.test(source),
    "不应再用 powershell 的 Expand-Archive：PowerShell 7 上会抛 MethodCountCouldNotFindBest",
  );
  assert.ok(
    !source.includes('runCommand("tar"'),
    'Windows 路径不能直接用 "tar"：PATH 里常是 Git 的 GNU tar，不认 zip',
  );
});

test("非 Windows 分支仍用 unzip，不受影响", () => {
  const source = readFileSync(SCRIPT_PATH, "utf8");
  assert.ok(source.includes('runCommand("unzip"'), "macOS / Linux 仍走 unzip");
});

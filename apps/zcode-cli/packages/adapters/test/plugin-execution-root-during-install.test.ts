import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { recoverAtomicTargetSync } from "../src/plugins/atomic-directory.js";

// 规格：docs/plugin-install-execution-root-spec.md。

async function withTargetDir(run: (target: string, backup: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), "plugin-execution-root-"));
  const target = join(root, "demo");
  const backup = join(root, ".demo.backup");
  try {
    await run(target, backup);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("安装事务窗口内（target 与 backup 都在）返回 target，而不是即将被删的 backup", async () => {
  await withTargetDir(async (target, backup) => {
    await mkdir(target, { recursive: true });
    await writeFile(join(target, "manifest.json"), '{"version":"new"}', "utf8");
    await mkdir(backup, { recursive: true });
    await writeFile(join(backup, "manifest.json"), '{"version":"old"}', "utf8");

    assert.equal(recoverAtomicTargetSync(target), target);
  });
});

test("只有 target 时返回 target", async () => {
  await withTargetDir(async (target) => {
    await mkdir(target, { recursive: true });
    assert.equal(recoverAtomicTargetSync(target), target);
  });
});

test("无活跃事务时 target 缺失、backup 存在：修复为 target 并返回它", async () => {
  await withTargetDir(async (target, backup) => {
    await mkdir(backup, { recursive: true });
    await writeFile(join(backup, "manifest.json"), '{"version":"old"}', "utf8");

    // 既有行为：无事务文件时把 backup 改名回 target。
    assert.equal(recoverAtomicTargetSync(target), target);
  });
});

test("finalize 删掉 backup 后仍指向 target，插件可读", async () => {
  await withTargetDir(async (target, backup) => {
    await mkdir(target, { recursive: true });
    await mkdir(backup, { recursive: true });

    const during = recoverAtomicTargetSync(target);
    await rm(backup, { recursive: true, force: true });
    const after = recoverAtomicTargetSync(target);

    assert.equal(during, target);
    assert.equal(after, target);
  });
});

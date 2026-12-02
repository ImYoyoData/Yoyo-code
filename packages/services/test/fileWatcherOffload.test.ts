import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createFileWatcherService } from "../src/fileWatcher/fileWatcherService.js";

// 规格：docs/file-watcher-offload-spec.md。
// 测试直接跑 .ts 源码，同目录没有编译后的 watchWorker.js；注入 .ts 入口让 tsx 加载它。
const TEST_WORKER_URL = new URL("../src/fileWatcher/watchWorker.ts", import.meta.url);

function createService() {
  return createFileWatcherService({ resolveWatchWorkerUrl: () => TEST_WORKER_URL });
}

async function withTempDir(run: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "file-watcher-offload-"));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("watch 建立成功并派发变更事件", async () => {
  await withTempDir(async (dir) => {
    const service = createService();
    try {
      const { id } = await service.watch({ path: dir });
      const events: { dirPath: string; changedPath?: string }[] = [];
      const subscription = service.onDynamicChange(id)((event) => events.push(event));

      await writeFile(join(dir, "a.txt"), "hello", "utf8");
      await new Promise((resolve) => setTimeout(resolve, 600));

      assert.ok(events.length > 0, "应当收到至少一次变更事件");
      assert.equal(events[0]?.dirPath, dir);
      subscription.dispose();
      await service.unwatch({ id });
    } finally {
      service.disposeAll();
    }
  });
});

test("目录不存在时 watch 拒绝，错误文本包含路径", async () => {
  const service = createService();
  try {
    const missing = join(tmpdir(), `file-watcher-missing-${Date.now()}`);
    await assert.rejects(
      () => service.watch({ path: missing }),
      (error: Error) => error.message.includes(missing),
    );
  } finally {
    service.disposeAll();
  }
});

test("unwatch 之后不再派发事件", async () => {
  await withTempDir(async (dir) => {
    const service = createService();
    try {
      const { id } = await service.watch({ path: dir });
      const events: unknown[] = [];
      service.onDynamicChange(id)((event) => events.push(event));

      await service.unwatch({ id });
      await writeFile(join(dir, "b.txt"), "after unwatch", "utf8");
      await new Promise((resolve) => setTimeout(resolve, 400));

      assert.equal(events.length, 0);
    } finally {
      service.disposeAll();
    }
  });
});

test("递归监视子目录变更", async () => {
  await withTempDir(async (dir) => {
    const nested = join(dir, "nested");
    await mkdir(nested);
    const service = createService();
    try {
      const { id } = await service.watch({ path: dir, recursive: true });
      const events: unknown[] = [];
      service.onDynamicChange(id)((event) => events.push(event));

      await writeFile(join(nested, "c.txt"), "nested", "utf8");
      await new Promise((resolve) => setTimeout(resolve, 600));

      assert.ok(events.length > 0, "递归监视应收到子目录变更");
      await service.unwatch({ id });
    } finally {
      service.disposeAll();
    }
  });
});

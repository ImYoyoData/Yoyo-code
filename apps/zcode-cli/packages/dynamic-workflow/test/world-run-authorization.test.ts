import assert from "node:assert/strict";
import test from "node:test";
import { InMemoryJournalStore, WorkflowEngine } from "../src/index.js";
import type { WorkflowDriver } from "../src/engine/types.js";

// 回归：上游 4.2.0 的 world.run 运行期授权（docs/dynamic-workflow/authoring.md「Running commands」）。
// 引擎只承认编译期收集、确认窗展示过的命令集；不在集合里的 run 在落 journal、进 driver 之前失败。

class FakeDriver implements Pick<WorkflowDriver, "journal" | "executeWorldRead" | "emit"> {
  readonly journal = new InMemoryJournalStore();
  readonly reads: Array<{ op: string; args: unknown[] }> = [];

  async executeWorldRead(op: string, args: unknown[]): Promise<unknown> {
    this.reads.push({ op, args });
    return { exitCode: 0, stdout: "", stderr: "" };
  }

  emit(): void {}
}

function setup(worldRunCommands?: ReadonlySet<string>) {
  const driver = new FakeDriver();
  const engine = new WorkflowEngine({
    runId: "run",
    driver: driver as unknown as WorkflowDriver,
    caps: { maxConcurrency: 4 },
    askSpecs: new Map(),
    validate: () => [],
    ...(worldRunCommands === undefined ? {} : { worldRunCommands }),
  });
  return { driver, engine };
}

test("已声明的命令执行并记入 world-run", async () => {
  const { driver, engine } = setup(new Set(["lean"]));
  const result = await engine.worldRead("site#1", "run", ["lean", ["a.lean"]]);
  assert.deepEqual(result, { exitCode: 0, stdout: "", stderr: "" });
  assert.equal(driver.reads.length, 1);
  assert.equal(driver.journal.getNode("run", "site#1", 1)?.kind, "world-run");
});

test("未声明的命令在落 journal 前拒绝，driver 不执行", async () => {
  const { driver, engine } = setup(new Set(["lean"]));
  await assert.rejects(engine.worldRead("site#1", "run", ["curl", ["https://example.com"]]), {
    code: "UndeclaredWorldRun",
  });
  assert.equal(driver.reads.length, 0);
  assert.equal(driver.journal.getNode("run", "site#1", 1), undefined);
});

test("没有命令集时 fail-closed，一条 run 也不能跑", async () => {
  const { driver, engine } = setup();
  await assert.rejects(engine.worldRead("site#1", "run", ["lean", ["a.lean"]]), {
    code: "UndeclaredWorldRun",
  });
  assert.equal(driver.reads.length, 0);
});

test("读取不受授权集影响", async () => {
  const { driver, engine } = setup();
  await engine.worldRead("site#1", "read", ["a.ts"]);
  assert.equal(driver.reads.length, 1);
  assert.equal(driver.reads[0]?.op, "read");
});

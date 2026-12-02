import assert from "node:assert/strict";
import test from "node:test";
import { createCrashRestartGuard } from "../src/main/desktopCrashRestart.js";

// 规格：docs/crash-restart-spec.md。
// 只测守卫的判定与合并语义；restartAppAfterCrash 会调用 Electron，不在单测里触发。

type Details = { reason: string; exitCode: number };

function createGuard(options: {
  quitting?: boolean;
  dialogAnswer?: boolean;
  log?: string[];
} = {}) {
  const prompts: (string | null)[] = [];
  const guard = createCrashRestartGuard({
    isAppQuitting: () => options.quitting === true,
    logger: { info: (message) => options.log?.push(message) },
    resolveParentWindow: () => null,
    showDialog: async () => {
      prompts.push("shown");
      return { restart: options.dialogAnswer === true };
    },
  });
  return { guard, prompts };
}

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test("正常崩溃弹一次对话框", async () => {
  const { guard, prompts } = createGuard();
  guard({ reason: "crashed", exitCode: 133 } as Details);
  await flush();
  assert.deepEqual(prompts, ["shown"]);
});

test("应用退出中不弹框", async () => {
  const { guard, prompts } = createGuard({ quitting: true });
  guard({ reason: "crashed", exitCode: 133 } as Details);
  await flush();
  assert.deepEqual(prompts, []);
});

test("killed 且退出码 0 不弹框（正常关闭）", async () => {
  const { guard, prompts } = createGuard();
  guard({ reason: "killed", exitCode: 0 } as Details);
  await flush();
  assert.deepEqual(prompts, []);
});

test("多次崩溃只弹一次", async () => {
  const log: string[] = [];
  const { guard, prompts } = createGuard({ log });
  guard({ reason: "crashed", exitCode: 133 } as Details);
  guard({ reason: "oom", exitCode: 137 } as Details);
  await flush();
  assert.deepEqual(prompts, ["shown"]);
  assert.ok(log.some((line) => line.includes("dialog already shown")));
});

test("弹框失败只记日志，不抛", async () => {
  const log: string[] = [];
  const guard = createCrashRestartGuard({
    isAppQuitting: () => false,
    logger: { info: (message) => log.push(message) },
    resolveParentWindow: () => null,
    showDialog: async () => {
      throw new Error("dialog boom");
    },
  });
  guard({ reason: "crashed", exitCode: 133 } as Details);
  await flush();
  assert.ok(log.some((line) => line.includes("dialog boom")));
});

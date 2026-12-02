import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { createTraceId, type SessionId } from "@zcode/contracts";
import { InMemoryRuntimeTaskRegistry } from "../src/runtime-task/registry.js";
import { createExploreSubagentPort } from "../src/subagent/runner.js";

// 规格：docs/subagent-cold-restore-spec.md。

const AGENT_ID = "agent_cold_restore";
const PARENT_SESSION_ID = "sess_parent_cold_restore" as SessionId;

async function createHarness() {
  const rootDir = await mkdtemp(join(tmpdir(), "zcode-cold-restore-"));
  const agentDir = join(rootDir, PARENT_SESSION_ID, AGENT_ID);
  const outputFile = join(agentDir, "output.txt");
  await mkdir(agentDir, { recursive: true });
  return { agentDir, outputFile, rootDir };
}

async function writeMetadata(
  agentDir: string,
  outputFile: string,
  overrides: Record<string, unknown>,
): Promise<void> {
  await writeFile(
    join(agentDir, "metadata.json"),
    JSON.stringify({
      agentId: AGENT_ID,
      childSessionId: `sess_subagent_${AGENT_ID}`,
      createdAt: new Date("2026-01-01T00:00:00Z").toISOString(),
      description: "cold restore test agent",
      metadataFile: join(agentDir, "metadata.json"),
      outputFile,
      parentSessionId: PARENT_SESSION_ID,
      parentToolUseId: "call_1",
      profileId: "general-purpose",
      status: "completed",
      taskOutputFile: join(agentDir, "task.output"),
      updatedAt: new Date("2026-01-01T00:01:00Z").toISOString(),
      workspaceRoot: dirname(agentDir),
      ...overrides,
    }),
    "utf8",
  );
}

function createHarnessPort(
  outputFile: string,
  registry: InMemoryRuntimeTaskRegistry,
  rootDir: string,
) {
  return createExploreSubagentPort({
    outputRootDir: rootDir,
    runtimeTaskRegistry: registry,
    resolveAgentOutputFile: (agentId) => (agentId === AGENT_ID ? outputFile : undefined),
    emitParentEvent: async () => {},
    runExploreAgent: async (request) => ({
      response: "resumed output",
      traceId: request.traceContext.traceId,
      events: [],
    }),
  });
}

function sendMessage(port: ReturnType<typeof createExploreSubagentPort>) {
  return port.sendMessage!({
    sessionId: PARENT_SESSION_ID,
    parentToolCallId: "call_1",
    to: AGENT_ID,
    summary: "follow up",
    message: "continue the task",
    workingDirectory: "/workspace",
    workspaceRoot: "/workspace",
    trace: {
      traceId: createTraceId(),
      sessionId: PARENT_SESSION_ID,
    },
  });
}

test("metadata status completed：冷恢复并进入后台 resume", async () => {
  const { agentDir, outputFile, rootDir } = await createHarness("completed");
  await writeMetadata(agentDir, outputFile, { status: "completed" });
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "success");
  assert.equal(result.delivery, "resumed_background");
  // 后台 resume 仍会写 output.txt / metadata.json；等它落定再删临时目录。
  await new Promise((resolve) => setTimeout(resolve, 300));
  await rm(rootDir, { recursive: true, force: true });
});

test("metadata status stopped 映射为 killed（以 registry 中恢复任务为准）", async () => {
  const { agentDir, outputFile, rootDir } = await createHarness("stopped");
  // profile 不存在，resume 会在 profile 查找处失败，留下冷恢复注册的原终态 snapshot。
  await writeMetadata(agentDir, outputFile, {
    profileId: "missing-profile",
    status: "stopped",
  });
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /profile missing-profile is unavailable/);
  const task = registry.get(AGENT_ID);
  assert.equal(task?.status, "killed");
  assert.equal(task?.agentType, "missing-profile");
  assert.equal(task?.outputFile, outputFile);
  await rm(rootDir, { recursive: true, force: true });
});

test("metadata status failed 映射为 failed", async () => {
  const { agentDir, outputFile, rootDir } = await createHarness("failed");
  await writeMetadata(agentDir, outputFile, {
    profileId: "missing-profile",
    status: "failed",
  });
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "failed");
  assert.equal(registry.get(AGENT_ID)?.status, "failed");
  await rm(rootDir, { recursive: true, force: true });
});

test("metadata status running：不恢复，返回失败", async () => {
  const { agentDir, outputFile, rootDir } = await createHarness("running");
  await writeMetadata(agentDir, outputFile, { status: "running" });
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /may still be running/);
  assert.equal(registry.get(AGENT_ID), undefined);
  await rm(rootDir, { recursive: true, force: true });
});

test("metadata agentId 不匹配：失败且不注册", async () => {
  const { agentDir, outputFile, rootDir } = await createHarness("completed");
  await writeMetadata(agentDir, outputFile, { agentId: "agent_other" });
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /metadata mismatch/);
  assert.equal(registry.get(AGENT_ID), undefined);
  await rm(rootDir, { recursive: true, force: true });
});

test("metadata parentSessionId 不匹配：失败且不注册", async () => {
  const { agentDir, outputFile, rootDir } = await createHarness("completed");
  await writeMetadata(agentDir, outputFile, { parentSessionId: "sess_other" });
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /metadata mismatch/);
  assert.equal(registry.get(AGENT_ID), undefined);
  await rm(rootDir, { recursive: true, force: true });
});

test("缺 childSessionId / profileId：失败且不注册", async () => {
  const { agentDir, outputFile, rootDir } = await createHarness("completed");
  await writeMetadata(agentDir, outputFile, { childSessionId: "", profileId: "" });
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /metadata mismatch/);
  assert.equal(registry.get(AGENT_ID), undefined);
  await rm(rootDir, { recursive: true, force: true });
});

test("metadata.json 缺失：按原失败返回", async () => {
  const { outputFile, rootDir } = await createHarness("completed");
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /No active local_agent task found/);
  assert.equal(registry.get(AGENT_ID), undefined);
  await rm(rootDir, { recursive: true, force: true });
});

test("metadata.json 损坏：按原失败返回，不抛", async () => {
  const { agentDir, outputFile, rootDir } = await createHarness("completed");
  await writeFile(join(agentDir, "metadata.json"), "{not json", "utf8");
  const registry = new InMemoryRuntimeTaskRegistry();

  const result = await sendMessage(createHarnessPort(outputFile, registry, rootDir));

  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /No active local_agent task found/);
  assert.equal(registry.get(AGENT_ID), undefined);
  await rm(rootDir, { recursive: true, force: true });
});

test("读 metadata 期间 registry 已恢复同一目标：以 registry 为准", async () => {
  const { outputFile, rootDir } = await createHarness("completed");
  const registry = new InMemoryRuntimeTaskRegistry();
  const concurrentTask = {
    agentId: AGENT_ID,
    agentType: "general-purpose",
    description: "restored by a concurrent call",
    status: "completed" as const,
    taskId: AGENT_ID,
    type: "local_agent" as const,
  };
  const port = createExploreSubagentPort({
    outputRootDir: rootDir,
    runtimeTaskRegistry: registry,
    resolveAgentOutputFile: () => {
      // 模拟另一个调用在 await readFile 期间先完成注册。
      registry.register(concurrentTask);
      return outputFile;
    },
    emitParentEvent: async () => {},
    runExploreAgent: async (request) => ({
      response: "",
      traceId: request.traceContext.traceId,
      events: [],
    }),
  });

  const result = await sendMessage(port);

  // 以 registry 的那份为准（缺 childSessionId 时由原有 resume 校验拒绝，而不是读磁盘重建）。
  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /missing child session id/);
  assert.equal(registry.get(AGENT_ID)?.description, "restored by a concurrent call");
  await rm(rootDir, { recursive: true, force: true });
});

test("transcript 没有 outputFile：按原失败返回", async () => {
  const { outputFile, rootDir } = await createHarness("completed");
  const registry = new InMemoryRuntimeTaskRegistry();
  const port = createExploreSubagentPort({
    outputRootDir: rootDir,
    runtimeTaskRegistry: registry,
    emitParentEvent: async () => {},
    runExploreAgent: async (request) => ({
      response: "",
      traceId: request.traceContext.traceId,
      events: [],
    }),
  });

  const result = await sendMessage(port);

  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /No active local_agent task found/);
  await rm(rootDir, { recursive: true, force: true });
});

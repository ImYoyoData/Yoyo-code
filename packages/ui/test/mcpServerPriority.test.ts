import assert from "node:assert/strict";
import { test } from "node:test";
import type { ZCodeMcpServer } from "@zcode/shared";
import { getServerPriority } from "../src/store/mcpStoreHelpers.js";

// 规格：docs/mcp-settings-reliability-spec.md「同名 server 优先级」。

function server(scope: ZCodeMcpServer["scope"]): ZCodeMcpServer {
  return {
    config: { command: "node", type: "stdio" },
    enabled: true,
    id: `${scope}:demo`,
    name: "demo",
    scope,
    source: "zcodeagentmcp",
    status: "unknown",
  } as ZCodeMcpServer;
}

test("user 同 workspace 重名时 user 胜出（与 CLI 一致）", () => {
  assert.ok(getServerPriority(server("user")) > getServerPriority(server("workspace")));
});

test("workspace 高于 common", () => {
  assert.ok(getServerPriority(server("workspace")) > getServerPriority(server("common")));
});

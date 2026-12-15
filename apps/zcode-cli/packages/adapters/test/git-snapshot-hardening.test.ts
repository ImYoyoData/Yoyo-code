import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  automaticGitEnv,
  parseSnapshotGitFilterDrivers,
  supportsSnapshotGitConfigCount,
} from "../src/context/git-snapshot.js";

// 回归：上游 4.2.0 的自动 git 快照加固。
// 自动 git 不经过权限判定，必须丢弃继承的 GIT_DIR / 配置变量，并在 status 前关掉 filter driver。

describe("自动 git 快照加固", () => {
  it("解析 filter driver 名称", () => {
    const stdout = "filter.cleanDriver.clean\0filter.Has=Eq.required\0";
    assert.deepEqual(parseSnapshotGitFilterDrivers(stdout), ["cleanDriver", "Has=Eq"]);
  });

  it("无法确认的配置键按 fail-closed 返回 null", () => {
    assert.equal(parseSnapshotGitFilterDrivers("core.fsmonitor\0"), null);
    assert.equal(parseSnapshotGitFilterDrivers("filter.clean\0"), null);
  });

  it("只有 Git >= 2.31 才支持 GIT_CONFIG_COUNT", () => {
    assert.equal(supportsSnapshotGitConfigCount("git version 2.30.0"), false);
    assert.equal(supportsSnapshotGitConfigCount("git version 2.31.0"), true);
    assert.equal(supportsSnapshotGitConfigCount("git version 3.0.0"), true);
    assert.equal(supportsSnapshotGitConfigCount("not git"), false);
  });

  it("丢弃继承的仓库变量并追加禁用 filter 的配置", () => {
    const env = automaticGitEnv(
      {
        GIT_DIR: "/tmp/other/.git",
        GIT_WORK_TREE: "/tmp/other",
        PATH: process.env.PATH,
      },
      process.platform,
      [["filter.cleanDriver.clean", ""]],
    );
    assert.equal(env.GIT_DIR, undefined);
    assert.equal(env.GIT_WORK_TREE, undefined);
    const count = Number(env.GIT_CONFIG_COUNT);
    assert.ok(count > 0);
    const pairs = Array.from({ length: count }, (_, index) => [
      env[`GIT_CONFIG_KEY_${index}`],
      env[`GIT_CONFIG_VALUE_${index}`],
    ]);
    assert.ok(pairs.some(([key]) => key === "core.fsmonitor"));
    assert.ok(
      pairs.some(([key, value]) => key === "filter.cleanDriver.clean" && value === ""),
    );
  });
});

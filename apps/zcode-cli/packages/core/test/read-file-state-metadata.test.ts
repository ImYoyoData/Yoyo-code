import assert from "node:assert/strict";
import test from "node:test";
import {
  createReadFileStateMetadataFromEntry,
  parseReadFileStateMetadata,
  sha256Utf16Le,
} from "../src/tool/read-file-state-metadata.js";

// 规格：docs/read-file-state-metadata-spec.md。

const COMPLETED_AT = new Date("2026-01-02T03:04:05.000Z");

function entry(content: string) {
  return {
    content,
    isPartialView: false,
    mtimeMs: 1_700_000_000_000,
    path: "D:\\work\\a.ts",
    readAt: COMPLETED_AT,
    revisionId: "rev-1",
    sizeBytes: Buffer.byteLength(content, "utf8"),
  };
}

test("新快照只写 contentSha256，不写正文", () => {
  const metadata = createReadFileStateMetadataFromEntry({
    completedAt: COMPLETED_AT,
    entry: entry("const a = 1;"),
    toolName: "Read",
  });

  assert.ok(metadata);
  assert.equal(metadata.content, undefined);
  assert.equal(metadata.contentSha256, sha256Utf16Le("const a = 1;"));
  assert.equal(JSON.stringify(metadata).includes("const a = 1;"), false);
});

test("新快照可以被解析回来，正文为空、哈希保留", () => {
  const metadata = createReadFileStateMetadataFromEntry({
    completedAt: COMPLETED_AT,
    entry: entry("hello"),
    toolName: "Read",
  });
  const parsed = parseReadFileStateMetadata({ readFileState: metadata });

  assert.ok(parsed);
  assert.equal(parsed.content, undefined);
  assert.equal(parsed.contentSha256, sha256Utf16Le("hello"));
  assert.equal(parsed.revisionId, "rev-1");
  assert.equal(parsed.sizeBytes, 5);
});

test("旧快照（只有正文）仍能解析", () => {
  const parsed = parseReadFileStateMetadata({
    readFileState: {
      content: "legacy body",
      isPartialView: false,
      mtimeMs: 1,
      path: "D:\\work\\old.ts",
      readAtMs: COMPLETED_AT.getTime(),
      revisionId: "rev-old",
      schemaVersion: 1,
      sizeBytes: 11,
      tool: "Read",
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.content, "legacy body");
  assert.equal(parsed.contentSha256, undefined);
});

test("正文与哈希都没有时不恢复", () => {
  const parsed = parseReadFileStateMetadata({
    readFileState: {
      isPartialView: false,
      mtimeMs: 1,
      path: "D:\\work\\none.ts",
      readAtMs: COMPLETED_AT.getTime(),
      revisionId: "rev",
      schemaVersion: 1,
      sizeBytes: 1,
      tool: "Read",
    },
  });

  assert.equal(parsed, undefined);
});

test("哈希按 UTF-16LE 计算：孤立代理字符不会与另一份正文撞哈希", () => {
  const loneSurrogate = "\uD800";
  const replacement = "\uFFFD";
  assert.notEqual(sha256Utf16Le(loneSurrogate), sha256Utf16Le(replacement));
  assert.equal(sha256Utf16Le("abc"), sha256Utf16Le("abc"));
});

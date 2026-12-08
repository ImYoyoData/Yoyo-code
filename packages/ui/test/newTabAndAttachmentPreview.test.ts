import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAttachmentPreviewKind } from "../src/lib/chatAttachmentMetadata.js";
import { resolveWebUrl } from "../src/new-tab-launcher/newTabUrl.js";

test("附件预览落点：文本 / PDF / 视频 / Office 可预览，图片与压缩包不进侧栏", () => {
  assert.equal(
    resolveAttachmentPreviewKind({ filename: "notes.md", mimeType: "text/markdown" }),
    "text",
  );
  assert.equal(
    resolveAttachmentPreviewKind({
      filename: "report.pdf",
      mimeType: "application/pdf",
    }),
    "pdf",
  );
  assert.equal(
    resolveAttachmentPreviewKind({ filename: "clip.mp4", mimeType: "video/mp4" }),
    "video",
  );
  assert.equal(
    resolveAttachmentPreviewKind({
      filename: "sheet.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    "office",
  );
  assert.equal(resolveAttachmentPreviewKind({ filename: "diagram.pptx", mimeType: "" }), "office");
  assert.equal(
    resolveAttachmentPreviewKind({ filename: "photo.png", mimeType: "image/png" }),
    null,
  );
  assert.equal(
    resolveAttachmentPreviewKind({ filename: "bundle.zip", mimeType: "application/zip" }),
    null,
  );
});

test("附件预览落点：mime 缺失时按扩展名识别文本类", () => {
  assert.equal(resolveAttachmentPreviewKind({ filename: "config.yaml", mimeType: "" }), "text");
  assert.equal(resolveAttachmentPreviewKind({ filename: "unknown.bin", mimeType: "" }), null);
});

test("网址识别：显式 URL 与本地端口优先，裸域名只在允许时识别", () => {
  assert.equal(resolveWebUrl("https://example.com/a", false), "https://example.com/a");
  assert.equal(resolveWebUrl("localhost:5173", false), "http://localhost:5173/");
  assert.equal(resolveWebUrl("http://localhost:3000", false), "http://localhost:3000/");
  assert.equal(resolveWebUrl("example.com", false), null);
  assert.equal(resolveWebUrl("example.com"), "https://example.com/");
});

test("网址识别：Windows 路径、含空格输入与非法凭据不识别为网址", () => {
  assert.equal(resolveWebUrl("C:\\work\\notes.md"), null);
  assert.equal(resolveWebUrl("D:/work/notes.md"), null);
  assert.equal(resolveWebUrl("not a url"), null);
  assert.equal(resolveWebUrl("https://user:pass@example.com"), null);
  assert.equal(resolveWebUrl("ftp://example.com"), null);
});

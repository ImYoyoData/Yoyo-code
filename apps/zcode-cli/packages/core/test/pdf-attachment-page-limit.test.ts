import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ModelFileContentBlock, ModelInputFormat } from "@zcode/contracts";
import { projectMessagesForInputFormat } from "../src/runtime/helpers/media-capability.js";

// 回归：上游 4.2.0 的 PDF 附件页数上限（message-attachments.md「PDF 附件的页数上限」）。
// 超过 Read 整读上限（10 页）的 PDF 不再整份发给模型，换成可按页读取的引用文字。

function pdfBlock(overrides: Partial<ModelFileContentBlock["source"]> = {}): ModelFileContentBlock {
  return {
    type: "file",
    mediaType: "application/pdf",
    name: "report.pdf",
    dataUrl: `data:application/pdf;base64,${Buffer.from("%PDF-1.7 test").toString("base64")}`,
    source: {
      id: "turn-attachment-1",
      kind: "local_file",
      mimeType: "application/pdf",
      path: "/tmp/report.pdf",
      pageCount: 23,
      ...overrides,
    },
  };
}

const FULL_FORMAT: ModelInputFormat = {
  supportsImage: true,
  supportsPdf: true,
  supportsVideo: true,
};

describe("PDF 附件页数上限", () => {
  it("超过 10 页且模型可按页读时换成引用文字", () => {
    const projection = projectMessagesForInputFormat(
      [{ role: "user", content: [pdfBlock()] }],
      FULL_FORMAT,
    );
    assert.equal(projection.omittedPdfPageLimitCount, 1);
    assert.equal(projection.omittedPdfCount, 1);
    const [block] = projection.messages[0]!.content as Array<{ type: string; text?: string }>;
    assert.equal(block?.type, "text");
    assert.match(block?.text ?? "", /23 pages/);
    assert.match(block?.text ?? "", /\/tmp\/report\.pdf/);
    assert.match(block?.text ?? "", /Maximum 20 pages per request/);
  });

  it("页数未知或未超过上限时保持整份发送", () => {
    for (const source of [{ pageCount: undefined }, { pageCount: 10 }]) {
      const projection = projectMessagesForInputFormat(
        [{ role: "user", content: [pdfBlock(source)] }],
        FULL_FORMAT,
      );
      assert.equal(projection.omittedPdfPageLimitCount, 0);
      const [block] = projection.messages[0]!.content as Array<{ type: string }>;
      assert.equal(block?.type, "file");
    }
  });

  it("模型不能按页读（不支持图片）时保持整份发送", () => {
    const projection = projectMessagesForInputFormat([{ role: "user", content: [pdfBlock()] }], {
      ...FULL_FORMAT,
      supportsImage: false,
    });
    assert.equal(projection.omittedPdfPageLimitCount, 0);
    const [block] = projection.messages[0]!.content as Array<{ type: string }>;
    assert.equal(block?.type, "file");
  });

  it("引用路径不是 .pdf 时保持整份发送，避免模型照文字读不到", () => {
    const projection = projectMessagesForInputFormat(
      [{ role: "user", content: [pdfBlock({ path: "/tmp/report.bin" })] }],
      FULL_FORMAT,
    );
    assert.equal(projection.omittedPdfPageLimitCount, 0);
    const [block] = projection.messages[0]!.content as Array<{ type: string }>;
    assert.equal(block?.type, "file");
  });

  it("不支持 PDF 的模型仍走原能力省略文案，不计入页数上限", () => {
    const projection = projectMessagesForInputFormat([{ role: "user", content: [pdfBlock()] }], {
      ...FULL_FORMAT,
      supportsPdf: false,
    });
    assert.equal(projection.omittedPdfPageLimitCount, 0);
    assert.equal(projection.omittedPdfCount, 1);
    const [block] = projection.messages[0]!.content as Array<{ type: string; text?: string }>;
    assert.match(block?.text ?? "", /does not support PDF input/);
  });
});

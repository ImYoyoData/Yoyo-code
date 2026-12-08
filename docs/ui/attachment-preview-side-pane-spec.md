# 附件预览侧栏规格

来源：上游 ZCode 4.2.0 `packages/ui/src/attachment-preview/` 与 `docs/ui/chat-file-attachments.md`「附件预览落点」。
本文件是本仓库的产品契约：新增或修改行为前先更新本文件。

## 产品规则

输入框和已发送消息里，右侧文件预览（`PreviewPane`）能显示的附件点击后在右侧面板打开独立的
「附件预览」标签：

| 附件类型                      | 落点                                                   |
| ----------------------------- | ------------------------------------------------------ |
| 图片                          | 保持现有大图预览（对话框 / gallery），不进入侧栏       |
| 文本类（md/json/py/csv 等）   | 侧栏附件预览，Markdown 默认先显示原文，可切换预览      |
| PDF                           | 侧栏附件预览，复用 `PreviewPane` 的 PDF 渲染           |
| 视频                          | 侧栏附件预览，复用 `PreviewPane` 的媒体播放器          |
| Office / PPTX（docx/xlsx 等） | 侧栏附件预览，复用 `PreviewPane` 的 Office / PPTX 渲染 |
| 其它（zip、旧版 doc 等）      | 不可预览，点击没有入口                                 |

- **渲染复用**：侧栏只提供「附件读取来源」，不自写文本 / 视频 / PDF / Office 渲染。
- **只读快照**：附件读取来源注入后，预览不显示文件动作（打开方式、在文件夹中显示），
  不能加代码评论，不监听文件变化。
- **读取来源**：
  - 已发送附件只经 `attachment/read` 读取，由 Agent 按 session + ref + row target + 序号授权；
    不接受任意路径。
  - 输入框里只有本机路径的附件（桌面文件选择器 / 零拷贝本地附件）经本机 host 的文件服务读取。
  - 输入框里的 Blob 附件由标签直接持有 Blob 读取；标签状态只在 renderer 内存，不落盘、不过 IPC。
- **生命周期**：卸载或关闭标签时取消在途读取并 revoke 本模块创建的 objectUrl；不加超时。
- **错误**：读取失败统一显示「附件已无法预览」，原始错误写日志，不把协议故障码直接展示给用户。
- **去重**：已发送附件身份 = `sessionId + ref`；输入框附件身份 = 输入框附件 id。
  同身份再次点击只激活已打开的标签，保留原 Blob 与读取结果。
- **草稿升级**：草稿里打开的输入框附件标签在首发升级为正式任务时跟随新任务，面板不收起。

## 状态所有者

| 状态                   | 所有者                                                       | 说明                                              |
| ---------------------- | ------------------------------------------------------------ | ------------------------------------------------- |
| 附件能否在侧栏打开     | `packages/shared/src/media-preview.ts`                       | App 可点判定与 Agent 授权共用同一份白名单         |
| 标签打开 / 去重 / 关闭 | `packages/ui/src/lib/workspaceSidePane.ts`                   | `openAttachmentPreviewSidePane` 是唯一打开入口    |
| 标签内容与读取生命周期 | `packages/ui/src/attachment-preview/`                        | 读取来源在 effect 创建，cleanup 时 abort + revoke |
| 已发送附件授权读取     | `V4ConversationContext.attachmentRead / attachmentReadRange` | 沿用消息行现有授权，不新增协议                    |
| 输入框附件内容         | `useComposerAttachments` 的附件项（`file` / `localPath`）    | 点击时把 Blob 或路径交给标签                      |

## 接口

```ts
// lib/workspaceSidePane.ts
type AttachmentPreviewSource =
  | {
      kind: "sent";
      sessionId: string;
      ref: string;
      target?: { rowId: number; entityId: string };
      attachmentIndex?: number;
    }
  | { kind: "composer"; attachmentId: string; blob: Blob }
  | { kind: "composer"; attachmentId: string; url: string }
  | { kind: "composer"; attachmentId: string; localPath: string };

interface OpenAttachmentPreviewSideTabRequest {
  filename: string;
  mediaType: string;
  localPath?: string;
  source: AttachmentPreviewSource;
}
interface OpenScopedAttachmentPreviewSideTabRequest extends OpenAttachmentPreviewSideTabRequest {
  workspacePath: string;
  workspaceIdentity?: string;
  remoteSessionId?: string;
}
```

`PreviewPane` 新增可选 `readSource`（`{ fileService, mediaPreviewService }`）与
`defaultMarkdownViewMode`（附件传 `"code"`）。`readSource` 缺省时行为不变。

## 时序

```mermaid
flowchart LR
    Click[附件点击] --> Resolve[resolveAttachmentPreviewKind]
    Resolve -->|可预览| Open[openAttachmentPreviewSidePane]
    Open --> Tab[attachment-preview 标签]
    Tab --> Source[创建读取来源]
    Source -->|composer blob/path| Local[Blob 或本机 fileService]
    Source -->|sent| Auth[attachment/read]
    Local --> Preview[PreviewPane]
    Auth --> Preview
```

## 边界

- 不新增协议命令；已发送附件只复用现有 `attachment/read` 授权。
- 不把附件字节写入全局 store 或持久化；标签只持有引用 / Blob。
- 图片继续走大图预览，不进入侧栏，避免两套图片查看体验。
- 话题历史、长粘贴文本等合成材料继续走文本弹窗，不进入侧栏。

## 验收

1. 输入框添加 `notes.md`，点击附件：右侧出现「附件预览」标签，显示原文（带高亮）。
2. 在附件预览里切换到预览视图：Markdown 正常渲染。
3. 输入框添加 PDF / 视频：点击后在侧栏用 `PreviewPane` 打开对应渲染器。
4. 输入框添加 docx / xlsx：点击后在侧栏打开 Office 渲染器。
5. 同一附件连续点击两次：只激活原标签，不重复打开。
6. 关闭标签：在途读取被取消，Blob objectUrl 被 revoke。
7. 已发送消息里的 txt / JSON 附件：点击后按消息行授权读取并显示；非授权路径无法读取。
8. 远程工作区：输入框里只有本机路径的附件仍从本机读取；已验证走本机 host 文件服务。
9. 附件被删除或读取失败：显示「附件已无法预览」，日志保留原始错误。
10. 草稿中打开输入框附件，发送消息后标签仍可见并归属新任务。

## 非目标

- 不把 zip 等 `PreviewPane` 不支持的格式做成可预览。
- 不在附件预览里提供下载、另存为、代码评论或打开到编辑器。

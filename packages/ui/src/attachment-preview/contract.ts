import type { AttachmentPreviewSidePaneTab } from "@/lib/workspaceSidePane.js";

export interface AttachmentPreviewSidePaneProps {
  tab: AttachmentPreviewSidePaneTab;
  /** 折叠/窄条时只渲染轻量外壳，避免 PDF/Office 重内容参与布局。 */
  renderHeavyContent?: boolean;
  onOpenBrowserUrl?: (url: string) => void;
}

import { useState } from "react";
import { VisitIcon } from "@/new-tab-launcher/VisitIcon.js";

/** 最近网站卡片预览：优先缓存缩略图，加载失败回退 favicon。 */
export function RecentVisitPreview({
  preview,
  favicon,
}: {
  preview?: string;
  favicon: string | null;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return preview && failed !== preview ? (
    <img
      data-testid="new-tab-recent-preview"
      src={preview}
      alt=""
      draggable={false}
      className="h-full w-full rounded-xl object-cover object-top"
      onError={() => setFailed(preview)}
    />
  ) : (
    <VisitIcon url={favicon} className="size-8" />
  );
}

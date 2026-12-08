import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button.js";
import { cn } from "@/components/lib/utils.js";
import type { LucideIcon } from "lucide-react";

/**
 * 「打开」工具入口行：内置应用与插件共用（本仓库暂无插件 UI，仅为内置入口提供）。
 * 整行是一个按钮，尾部「打开」只做视觉胶囊，避免按钮嵌套按钮。
 */
export function SidePaneLauncherRow({
  itemId,
  icon: Icon,
  label,
  description,
  actionLabel,
  onOpen,
}: {
  itemId: string;
  icon: LucideIcon;
  label: string;
  description?: string;
  actionLabel: string;
  onOpen: () => void;
}) {
  const content: ReactNode = (
    <>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface">
        <Icon className="size-6 text-foreground-subtle" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-ui-base font-semibold text-foreground">{label}</span>
        {description ? (
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-ui-sm text-foreground-subtle">
            <span className="truncate">{description}</span>
          </span>
        ) : null}
      </span>
    </>
  );
  return (
    <button
      type="button"
      data-side-pane-open-tab-item={itemId}
      className="flex w-full min-w-0 items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-input-border-focused"
      onClick={onOpen}
    >
      {content}
      <span
        aria-hidden="true"
        className={cn(
          buttonVariants({ variant: "secondary", size: "sm" }),
          "shrink-0 rounded-full",
        )}
      >
        {actionLabel}
      </span>
    </button>
  );
}

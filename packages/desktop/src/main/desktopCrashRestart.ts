// 桌面崩溃后的手动重启：renderer 进程崩溃或 React 根级错误时的「重启应用」出口。
// 规格：docs/crash-restart-spec.md。
//
// 设计要点：
// - 重启动作只有这一个 owner，模块级标志保证 app.relaunch() 只执行一次。
// - 不等待 renderer / Host 清理屏障或退出确认：崩溃后这些状态本来就不可信。
// - 不删除配置、凭据或历史，也不写恢复状态文件。

import type { BrowserWindow } from "electron";

let restartIssued = false;

/** 立即重启应用。重复调用是 no-op。 */
export function restartAppAfterCrash(): void {
  if (restartIssued) return;
  restartIssued = true;
  // 动态导入与同目录其它 main 模块一致；测试在非 Electron 环境里也能加载本模块。
  void import("electron").then(({ app }) => {
    app.relaunch();
    app.exit(0);
  });
}

export interface CrashRestartGuardOptions {
  /** 应用已在退出流程中时不再弹崩溃提示。 */
  isAppQuitting: () => boolean;
  /** 业务窗口崩溃时用于定位弹窗父窗口。 */
  resolveParentWindow: () => BrowserWindow | null;
  showDialog: (parent: BrowserWindow | null) => Promise<{ restart: boolean }>;
  logger: { info: (message: string) => void };
}

/**
 * 创建进程级崩溃处理器。全应用最多弹一次崩溃对话框：后续崩溃只记录日志。
 *
 * 排除三种不应提示的情况：正常退出、`killed` 且退出码 0、应用已在退出中。
 */
export function createCrashRestartGuard(options: CrashRestartGuardOptions) {
  let prompted = false;

  return function handleRenderProcessGone(
    details: Electron.RenderProcessGoneDetails | undefined,
  ): void {
    if (options.isAppQuitting()) return;
    if (details?.reason === "killed" && details.exitCode === 0) return;
    if (prompted) {
      options.logger.info(
        `[crash-restart] renderer gone again (reason=${details?.reason ?? "unknown"}), dialog already shown`,
      );
      return;
    }
    prompted = true;
    options.logger.info(
      `[crash-restart] renderer gone (reason=${details?.reason ?? "unknown"}, exitCode=${String(details?.exitCode)}), prompting`,
    );

    void options
      .showDialog(options.resolveParentWindow())
      .then((result) => {
        if (result.restart) restartAppAfterCrash();
      })
      .catch((error: unknown) => {
        options.logger.info(
          `[crash-restart] dialog failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
  };
}

/** 测试专用：重置重启标志。 */
export function __resetCrashRestartStateForTest(): void {
  restartIssued = false;
}

import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import { Emitter, Event, type Event as RpcEvent } from "@zcode/rpc";
import type { FileWatchEvent } from "@zcode/shared";
import { createServiceLogger, type ServiceLogger } from "#src/logger/serviceLogger.js";
import type { IFileWatcherService } from "./fileWatcher.js";
import { registerMemoryDiagnosticsProvider } from "#src/memoryDiagnostics.js";

/** 防抖时间（ms）——批量文件变更（如 git checkout）时避免频繁刷新 */
const DEBOUNCE_MS = 150;

/**
 * 建立 watcher 的超时（ms）。fs.watch 的 open() 卡住时 worker 既不回 ready 也不报错，
 * 没有这个上限订阅方会永远等一个永远不会来的 id。超时只放弃本次建立，不改业务语义。
 */
const WATCH_START_TIMEOUT_MS = 10_000;

interface WatcherInstance {
  path: string;
  worker: Worker;
  changeEmitter: Emitter<FileWatchEvent>;
  /** 防抖定时器 */
  debounceTimer: ReturnType<typeof setTimeout> | null;
  /** 同一防抖窗口只含一个明确路径时才透传，避免过滤掉同批次里的目标文件事件 */
  pendingChangedPaths: Set<string>;
  hasUnknownChangedPath: boolean;
}

type WorkerMessage =
  | { type: "change"; fileName: string | null }
  | { type: "error"; message: string }
  | { type: "started" };

function resolveFileWatchChangedPath(
  watchedDirectoryPath: string,
  fileName: string | Buffer | null,
): string | undefined {
  if (fileName === null) {
    return undefined;
  }
  const normalizedFileName = fileName.toString().trim();
  return normalizedFileName ? resolve(watchedDirectoryPath, normalizedFileName) : undefined;
}

export function createFileWatcherService(options?: {
  logger?: ServiceLogger;
  /**
   * worker 入口的运行时地址。桌面端在 tsup 里显式产出 `out/watchWorker.js`，打包态与
   * 源码态的目录不同；宿主注入正确地址，缺省回落到同目录编译产物。
   */
  resolveWatchWorkerUrl?: () => URL;
}): IFileWatcherService {
  const log = options?.logger ?? createServiceLogger("file-watcher");
  const watchers = new Map<string, WatcherInstance>();
  let nextId = 0;
  // 内存诊断计数器：客户端断连不回收 watcher 时
  // 这里会只增不减。
  const memoryDiagnostics = registerMemoryDiagnosticsProvider("fileWatcher", () => ({
    open: watchers.size,
  }));

  function cleanup(id: string): void {
    const w = watchers.get(id);
    if (!w) return;
    if (w.debounceTimer) clearTimeout(w.debounceTimer);
    // 先删记录再关 worker：worker 退出期间的迟到消息找不到实例即被忽略。
    watchers.delete(id);
    void w.worker.terminate();
    w.changeEmitter.dispose();
  }

  /** 一个 worker 线程内的目录监听；把变更送进主线程的防抖缓冲。 */
  function handleWorkerChange(id: string, instance: WatcherInstance, fileName: string | null) {
    const changedPath = resolveFileWatchChangedPath(instance.path, fileName);
    if (changedPath) {
      instance.pendingChangedPaths.add(changedPath);
    } else {
      instance.hasUnknownChangedPath = true;
    }

    // 防抖：连续变更只触发一次刷新
    if (instance.debounceTimer) clearTimeout(instance.debounceTimer);
    instance.debounceTimer = setTimeout(() => {
      instance.debounceTimer = null;
      const onlyChangedPath =
        !instance.hasUnknownChangedPath && instance.pendingChangedPaths.size === 1
          ? instance.pendingChangedPaths.values().next().value
          : undefined;
      instance.pendingChangedPaths.clear();
      instance.hasUnknownChangedPath = false;
      instance.changeEmitter.fire({
        dirPath: instance.path,
        ...(onlyChangedPath ? { changedPath: onlyChangedPath } : {}),
      });
    }, DEBOUNCE_MS);
  }

  return {
    async watch(params: { path: string; recursive?: boolean }): Promise<{ id: string }> {
      const id = String(nextId++);
      const changeEmitter = new Emitter<FileWatchEvent>();
      const recursive = params.recursive ?? false;

      // 修复原因：原先 watch() 在 Host 主线程同步调用 fs.watch，libuv 先同步 open() 目录；
      // 一次卡住的 open() 会让 Host 的全部 RPC 停住几十秒。现在每个 watcher 一个 worker 线程，
      // 卡住的 open() 只阻塞它自己的线程。规格：docs/file-watcher-offload-spec.md。
      // worker 入口的解析走注入：服务包被桌面端内联打包后，同目录只有 .ts 源码，
      // 运行时路径由打包产物决定。缺省时按源码目录里的编译产物解析。
      const workerUrl = options?.resolveWatchWorkerUrl?.() ?? new URL("./watchWorker.js", import.meta.url);
      const worker = new Worker(workerUrl);

      const instance: WatcherInstance = {
        path: params.path,
        worker,
        changeEmitter,
        debounceTimer: null,
        pendingChangedPaths: new Set(),
        hasUnknownChangedPath: false,
      };

      try {
        await new Promise<void>((resolvePromise, rejectPromise) => {
          let settled = false;
          const settle = (error?: Error): void => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (error) rejectPromise(error);
            else resolvePromise();
          };
          // worker 既不回 started 也不报错（open() 卡住）时，建立超时是唯一出口。
          const timer = setTimeout(() => {
            settle(new Error(`建立监听超时（${WATCH_START_TIMEOUT_MS}ms）`));
          }, WATCH_START_TIMEOUT_MS);

          worker.on("message", (message: WorkerMessage) => {
            const current = watchers.get(id);
            if (message.type === "started") {
              settle();
              return;
            }
            if (!current) return;
            if (message.type === "change") {
              handleWorkerChange(id, current, message.fileName);
              return;
            }
            // 建立阶段的错误（路径不存在、无权限）要先让 watch() 拒绝；否则调用方会拿到
            // 一个已经失效的 id，还得等事件订阅时才发现。
            if (!settled) {
              settle(new Error(message.message));
              return;
            }
            // 监视目录被删除/重命名时，发送最终事件并清理。
            log.warn(undefined, "文件监听器异常，清理 watcher", {
              id,
              path: current.path,
              error: message.message,
            });
            current.changeEmitter.fire({ dirPath: current.path });
            cleanup(id);
          });
          worker.on("error", (error) => {
            if (!settled) {
              settle(error instanceof Error ? error : new Error(String(error)));
              return;
            }
            const current = watchers.get(id);
            if (!current) return;
            log.warn(undefined, "文件监听器线程异常，清理 watcher", {
              id,
              path: current.path,
              error: error instanceof Error ? error.message : String(error),
            });
            current.changeEmitter.fire({ dirPath: current.path });
            cleanup(id);
          });

          // 登记必须在发 start 之前：worker 可能立刻回 started/changed。
          watchers.set(id, instance);
          worker.postMessage({ path: params.path, recursive, type: "start" });
        });
      } catch (error) {
        cleanup(id);
        changeEmitter.dispose();
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`无法监视目录 '${params.path}': ${message}`);
      }

      return { id };
    },

    async unwatch(params: { id: string }): Promise<void> {
      cleanup(params.id);
    },

    disposeAll(): void {
      memoryDiagnostics.dispose();
      const ids = Array.from(watchers.keys());
      for (const id of ids) {
        cleanup(id);
      }
    },

    onDynamicChange(id: string): RpcEvent<FileWatchEvent> {
      const watcher = watchers.get(id);
      if (!watcher) {
        // watch() 成功返回后，renderer 订阅 onDynamicChange 前，底层 fs.watch
        // 仍可能因目录删除/重命名/平台 watcher 错误触发 cleanup。stale watcher id
        // 是可恢复状态，不能 throw 到 RPC 事件订阅链路导致 host 进程退出。
        log.warn(undefined, "忽略已失效的文件监听订阅", { id });
        return Event.None;
      }
      return watcher.changeEmitter.event;
    },
  };
}

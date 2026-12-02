// 文件监听的 worker 线程：把 fs.watch 的建立与事件回调从 Host 主线程移出去。
//
// 修复原因：Host 在主线程同步调用 fs.watch，libuv 在 macOS 上先同步 open() 目录再注册
// FSEvents；一次卡住的 open()（网络盘、慢挂载、超大目录、系统卡顿）会让 Host 的全部 RPC
// 停住几十秒。规格：docs/file-watcher-offload-spec.md。
//
// 协议：worker 只负责“监听并上报”，不决定业务语义。每个 watcher 一个独立的 worker 线程，
// 这样一次卡住的 open() 只阻塞它自己的线程；失败通过 message 上报，由主线程决定降级。

import { statSync, watch, type FSWatcher } from "node:fs";
import { parentPort } from "node:worker_threads";

interface StartMessage {
  type: "start";
  path: string;
  recursive: boolean;
}

interface CloseMessage {
  type: "close";
}

type IncomingMessage = StartMessage | CloseMessage;

interface ChangeMessage {
  type: "change";
  fileName: string | null;
}

interface ErrorMessage {
  type: "error";
  message: string;
}

interface StartedMessage {
  type: "started";
}

let watcher: FSWatcher | undefined;

function closeWatcher(): void {
  watcher?.close();
  watcher = undefined;
}

parentPort?.on("message", (message: IncomingMessage) => {
  if (message.type === "close") {
    closeWatcher();
    return;
  }
  if (message.type !== "start") return;

  try {
    // 原先在主线程由 fs.watch 同步抛出的 ENOENT，在 worker 里会变成异步 error 事件，
    // 主线程只能等建立超时。这里先同步 statSync 探一次，保持「路径不存在立刻失败」。
    statSync(message.path);
    watcher = watch(message.path, { recursive: message.recursive }, (_eventType, fileName) => {
      // fs.watch 的 fileName 类型是 string | Buffer | null；Buffer 只在编码非 utf8 时出现。
      const payload: ChangeMessage = {
        type: "change",
        fileName:
          fileName === null ? null : typeof fileName === "string" ? fileName : String(fileName),
      };
      parentPort?.postMessage(payload);
    });
    watcher.on("error", (error: unknown) => {
      const payload: ErrorMessage = {
        type: "error",
        message: error instanceof Error ? error.message : String(error),
      };
      parentPort?.postMessage(payload);
      closeWatcher();
    });
    // fs.watch 返回即表示监听已建立；主线程据此解除建立超时。
    parentPort?.postMessage({ type: "started" } satisfies StartedMessage);
  } catch (error) {
    const payload: ErrorMessage = {
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    };
    parentPort?.postMessage(payload);
  }
});

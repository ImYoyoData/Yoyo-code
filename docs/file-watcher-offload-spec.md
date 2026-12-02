# 文件监听线程隔离契约

覆盖 `IFileWatcherService` 的建立与事件路径。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 的 issue host-file-watcher-legacy/01。

## 问题

`watch()` 在 Host 主线程同步调用 `fs.watch`。libuv 在 macOS 上先同步 `open()` 目录再注册
FSEvents；一次卡住的 `open()`（网络盘、慢挂载、超大目录、系统卡顿）会让 Host 的全部 RPC
停住几十秒——发送消息、设置页、任务列表都没有响应。上游 E2E 记录过一次 73 秒与一次 18 秒。

上游当时选择「记录问题、未修」。这里用 worker 线程隔离，不改变业务语义。

## 规则

1. **每个 watcher 一个 worker 线程**：`fs.watch` 的建立与事件回调都跑在 worker 里。
   一次卡住的 `open()` 只阻塞它自己的线程，Host 主线程继续服务其它 RPC。
2. **建立超时 10 秒**：worker 既不回 `started` 也不报错时，`watch()` 以「建立监听超时」拒绝，
   并终止该 worker。超时只放弃本次建立，不掩盖错误——worker 报的错照常抛出。
3. **事件语义不变**：worker 只上报 `(fileName | null)`；防抖（150ms）、`changedPath` 归一化、
   目录删除时补发最终事件并清理，全部仍在主线程完成。
4. **资源释放**：`unwatch` / `disposeAll` / 建立失败 / worker 报错都终止对应 worker 并移除记录。
   记录先删、worker 后关，迟到的消息因找不到实例被忽略。
5. **不新增依赖**：用 `node:worker_threads`，不引入 chokidar 等第三方监听库。

## 已知限制

worker 线程仍有各自的 libuv 线程池；同时卡住的数量超过线程池大小时，新的 `fs.watch` 建立
也会排队。相比「主线程整体停住」，这已经把影响限制在监听建立本身。

## 验收场景

- 正常目录 → `watch()` 返回 id，变更经防抖后按原格式派发。
- 目录不存在 → `watch()` 拒绝，错误文本包含路径。
- worker 建立后目录被删除 → 补发一次 `{ dirPath }` 事件并清理。
- `unwatch` → worker 终止，之后不再有事件。
- worker 卡住不响应 → 10 秒后 `watch()` 拒绝，不阻塞其它 RPC。

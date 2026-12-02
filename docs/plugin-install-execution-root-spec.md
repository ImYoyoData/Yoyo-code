# 插件安装事务期间的执行根契约

覆盖插件发现/启动路径在安装事务进行中应读哪个目录。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 的 issue mcp-settings-legacy/06。

## 问题

`applyAtomicDirectory` 的提交序列是：

```
rename(target, backup)      ← 旧版本移到 backup
rename(staging, target)     ← 新版本原子落位
... 调用方写权威状态 ...
finalize() → rm(backup)     ← 删除 backup
```

在这个窗口里，`target` 已经是**完整的新版本**（原子 rename 保证），`backup` 也已经完整。
但 `recoverAtomicTargetSync` 在 standalone 模式下优先返回 `backup`：

```ts
if (existsSync(backupPath)) return backupPath;   // ← 这里
if (transaction.hadTarget && existsSync(targetPath)) return targetPath;
```

插件发现（`resolveInstalledPluginRoot` → `loadPlugin`）不持写锁，于是可能从 `backup` 读
manifest 与组件；`finalize()` 随后 `rm(backup)`，正在运行的插件目录被删。

## 规则

1. **优先读 target**：`target` 存在时一律返回 `target`。理由：`target` 只会由原子 rename
   创建，要么是旧版本、要么是新版本，永远是完整目录；而 `backup` 会在 `finalize` 时被删。
2. **target 不存在时按既有恢复语义修复**：没有活跃事务时，`recoverAtomicTargetSync` 会把
   backup 改名回 target 并返回 target（既有行为，不是只读查询）。活跃事务期间不修复，
   只选一个稳定路径返回。
3. **读取方保持不持锁**：发现路径是只读的，不应为读 manifest 去抢写锁（会与安装互相阻塞）；
   正确性靠「返回的路径不会被删除」保证。
4. 协调模式（coordinated）下「权威状态是否已提交」只影响**代际语义**，不影响返回路径的
   稳定性；两种模式都优先 target。

## 验收场景

- 安装事务进行中（target 与新版本都已落位、backup 仍在）→ 发现路径返回 target。
- 事务 1 版本、无 backup → 返回 target。
- 异常中断：target 缺失但 backup 存在 → 返回 backup（现有恢复行为）。
- finalize 删除 backup 后 → 发现路径仍指向 target，插件继续可读。

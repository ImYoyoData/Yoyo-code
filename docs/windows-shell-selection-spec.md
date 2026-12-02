# Windows Shell 选择与 CMD 提示契约

本规格覆盖 Windows 上没有 Git Bash 时 Bash 工具的实际执行 shell、环境公告里给模型的提示，以及默认 shell 名称的统一来源。改动这些行为前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445`（v4.0.0）里的三条修复：选择层回落 CMD、`ComSpec` 统一查找、环境公告的 CMD 规则。

## 问题

Windows 上找不到 Git Bash 时，选择层返回 `legacy-shell` / `system shell`（无 path、无 provider），执行层再自行读 `ComSpec` 用 `cmd.exe`。结果是：

- 模型看到的 Shell 是 `system shell`，工具名和描述都说 bash，于是按 bash 语法写命令（`ls`、`cat`、`head`）；`cmd.exe` 不认，命令失败。
- 权限层拿到 `legacy-shell` 一律按 unsupported 处理，危险命令不会被拦。

## 状态所有者

| 状态 | 所有者 | 说明 |
| --- | --- | --- |
| Windows CMD 的显示名 | `packages/contracts/src/interfaces/execution.port.ts` 的 `WINDOWS_CMD_SHELL_DISPLAY_NAME` | 唯一常量。选择层、环境公告、工具描述共用；不得再写字面量 `"CMD"` / `"cmd.exe"` |
| `ComSpec` 的读取 | `packages/adapters/src/exec/windows-executable.ts` 的 `resolveWindowsComSpec()` | Windows 环境变量名大小写不敏感；缺失时回落 `cmd.exe` |
| shell 选择 | `packages/adapters/src/exec/bash-shell-provider.ts` 的 `resolveEffectiveWindowsBashShellSelection()` | 决定 provider 与 `ExecutionShellSelection`，同一份结果同时给模型、权限和执行层 |
| 模型可见的 Shell 行 | `packages/core/src/context/sections/env-info.ts` 的 `shellLine()` | 仅当 display.name 等于 `WINDOWS_CMD_SHELL_DISPLAY_NAME` 时追加 CMD 规则 |

## 规则

1. **选择层必须给出具体 provider。** Windows 上 Git Bash 找不到、且没有用户配置覆盖时，返回 `dialect: "cmd"`、`path` 为 `ComSpec`、`display.name` 为 `WINDOWS_CMD_SHELL_DISPLAY_NAME` 的 selection，`source: "auto-detected"`、`id: "auto:cmd"`。不再返回 `legacy-shell`。
2. **单一 `ComSpec` 规则。** `execution-command.ts`、`outputEncoding.ts`、`bash-shell-provider.ts` 一律调用 `resolveWindowsComSpec(env)`；删除各文件里重复的 `getEnvValue(env, "ComSpec", "win32")`。
3. **模型必须知道是 cmd.exe。** Shell 行的 display.name 为 `cmd.exe` 时，在括号里追加 CMD 规则：不要用 `ls/cat/head/tail/grep/wc` 等 Unix 命令，列目录/读文件用专门工具，需要 shell 命令时用 `dir`、`type`、`findstr`。
4. **Git Bash 发现范围不变。** 本次只修回落，不扩大 Git Bash 发现路径（注册表/配置发现属于另一项）。

## 验收场景

- Windows、`exists` 对 Git Bash 返回 false、无覆盖 → selection 为 `dialect: "cmd"`、`path` 等于注入的 `ComSpec`、`display.name === "cmd.exe"`。
- 用户显式选择 CMD（`source: "user-config"`）→ 仍走原有 override 分支，display.name 统一为 `cmd.exe`。
- `ComSpec` 以 `comspec` 小写出现在 env 中 → 三处读取都能取到同一个值。
- Shell 行为 `cmd.exe` 时，环境公告的 Shell 行包含 CMD 规则；`cmd.exe` 之外的 Shell 名不带这条规则。
- `/bin/sh`、Git Bash、用户显式覆盖的既有行为不变。

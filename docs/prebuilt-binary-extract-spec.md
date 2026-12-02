# 预编译二进制解压契约

覆盖 `scripts/prebuilt-binary-extract.mjs` 如何解压仓库内的预编译归档。
改动前先更新本文件。

## 问题

Windows 上 zip 归档原先用 `powershell.exe -Command "Expand-Archive"` 解压。
`Expand-Archive -Force` 在 PowerShell 7 的 Archive 模块里走
`ZipFileExtensions.ExtractToDirectory(archive, destination, overwrite)` 三参数重载，
该重载在 CI 的 PS7 上不存在，抛 `MethodCountCouldNotFindBest`：

```
Cannot find an overload for "ExtractToDirectory" and the argument count: "3".
Error: Failed to locate ugrep.exe in extracted archive
```

Windows 发布构建因此整条失败（`prepare:native-search` → `prepare:runtime-assets` → `bundle`）。
本机 Windows PowerShell 5.1 正常，所以本地通常复现不出来。

## 规则

1. **Windows zip 用系统自带的 bsdtar**：`%SystemRoot%\System32\tar.exe -xf <zip> -C <dir>`。
   Win10 1803+ 随系统提供，支持 zip，与 PowerShell 版本无关。
2. **必须用绝对路径**。PATH 里的 `tar` 通常是 Git 的 GNU tar，它不认 zip（会报
   `This does not look like a tar archive`）。
3. **非 Windows 不变**：macOS / Linux 继续用 `unzip -q`。
4. **`.tar.gz` 不变**：仍走 `tar -xzf`，已有盘符冒号与 MSYS 转换的兼容处理保留。
5. 解压后仍然按 `findPrebuiltBinary` 递归找目标文件，找不到时报错。

## 验收场景

- Windows + zip → 用 `System32/tar.exe` 解出目标二进制。
- Windows + PATH 里 tar 指向 Git 的 GNU tar → 不受影响（用的是绝对路径）。
- macOS / Linux + zip → 仍用 `unzip`。
- 任意平台 + tar.gz → 行为不变。

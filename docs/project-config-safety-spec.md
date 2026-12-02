# 项目配置安全边界契约

覆盖项目级 `.yoyo-code/config.json` 能影响什么。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里的两条修复：
`hookMatcherSchema` 空串兼容、项目级 `plugins.options` 不进可执行配置。

## 问题

1. `matcher: z.string().min(1).optional()` 拒绝空串。旧配置用空串表示「无筛选」，
   一份 hook 配置就能让**整份用户配置**解析失败。
2. 项目级 schema 允许 `plugins.options`。插件选项可展开为解释器、命令和环境变量，
   仓库作者能借它影响本机执行；已安装插件不应替仓库输入建立信任。
3. `config-merger` 的 `skillOverrides` / `commandOverrides` 展开发生在 `Object.assign` 之后，
   那时 `result` 已是本层值，用户与项目各写一个 skill 时只剩项目的那个。

## 规则

1. **hook matcher 空串归一为「无筛选」**：`.transform((m) => m || undefined)`，不再 `min(1)`。
2. **项目级配置不接受 `plugins.options`**。项目级 `plugins` 只保留 `enabledPlugins`；
   `options` 只来自用户私有配置。非法值按缺省处理，不能拖垮同文件其它声明。
3. **`skillOverrides` / `commandOverrides` 按键合并**：展开前先保存低优先级层的值，
   与本文件其余嵌套字段（`plugins`、`hooks`）同一处理方式。
4. **其它嵌套字段同样按键合并**：`modelStream`、`features`、`memory`、`skills`、`logging`、
   `toolConcurrency`、`modelAnomalyGuard`、`ui` 都在 `Object.assign` 之前保存低优先级层的值。
5. **`permission` 按方向合并，`network` / `storage` 按键合并**：见
   [config-nested-merge-security-spec.md](./config-nested-merge-security-spec.md)。
   禁令类字段跨层取并集，放宽类字段只认最高层，网络与存储按用户的配置生效。

## 验收场景

- hook 配置 `{"matcher": "", "hooks": [...]}` → 解析成功，matcher 归一为 undefined。
- 项目配置写 `plugins: { options: {...} }` → options 不进入 merged 配置。
- 用户写 `skillOverrides: {a: {enable: false}}`、项目写 `{b: {enable: false}}` → 合并后两者都在。
- 同名字段（用户和项目都写 `a`）→ 项目层覆盖用户层（与既有优先级一致）。

# MCP 设置页可靠性契约

覆盖 MCP 开关的持久化、同名 server 的优先级、以及设置页与会话行为的一致性。
改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里 mcp-settings-legacy 的核查结论。

## 1. 开关持久化

- `toggleServer` **先落盘、再改本地状态**。落盘失败时不翻转 `enabledStates` 与 `servers[].enabled`，
  并把错误抛给调用方，由设置页提示用户。
- 理由：`buildServerList` 里 `enabledStates` 永久优先于磁盘值；一次失败若仍翻转本地状态，
  整个会话的开关会与磁盘/agent 持续相反。
- 编辑保存链路不写 legacy `enable: false`，统一走 `enabled`（读取侧仍兼容 legacy `enable`）。

## 2. 同名 server 优先级

- **user 覆盖 project**。这是 CLI 的 `resolveEffectiveMcpServers` 既有规则
  （`config-factory.ts` 的 "user config shadows project config"）。
- 设置页 `getServerPriority` 必须与之一致：`user > workspace > 其它`。
- 理由：设置页刷新走 `mcp/list` 并把结果作为显式 `mcpServers` 下发；两边规则相反会让同一个
  名字在设置页和真实会话里指向不同配置。

## 3. 已知不修项

- **MCP 列表不显示 scope badge**：当前设计按 scope 分视图，badge 冗余。只有产品重新要求
  spec 里的 badge 时才去掉 `hideMetadata`。
- **从 workspace 直接打开 MCP 设置不带 scope**：默认 User + 下拉自选是当前设计，跨导航协议
  的改动需要产品确认。
- **elicitaiton 等待计入工具超时**：本地没有 MCP elicitation 实现（客户端未声明该 capability），
  无可复现路径。
- **安装事务进行中把 backup 当插件执行根**：属事务一致性缺陷，先对齐崩溃恢复语义再动。

## 验收场景

- 落盘失败 → 开关保持原状，界面弹出失败提示。
- 落盘成功 → 本地状态更新，agent 侧读到新值。
- 同名 server 同时存在 user 与 workspace 两条 → 设置页与会话都选 user 那条。

# 配置嵌套字段合并的安全方向契约

覆盖 `mergeConfigs` 里 `permission`、`network`、`storage` 三个字段如何跨层合并。
改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里 config-merge-legacy/01 的 needs-triage 项。

## 问题

`Object.assign(result, config)` 先执行，之后才按字段展开，所以
`{ ...result.permission, ...config.permission }` 等于 `config.permission`——低优先层的键丢失。

Desktop 新建会话总会带 `runtimeConfig.mode`，经 `createConfigCliOverrides` 变成
`cliOverrides.permission = { mode }`。于是用户配置里的**整个 permission 对象**被
`{ mode }` 覆盖：`disallowedTools`（用户写的禁令）与 `allowedTools`（免审批清单）
一起消失。

## 合并方向

字段按「合并后会把权限放宽还是收紧」分两类，**方向不同，规则不同**。

| 字段 | 方向 | 规则 |
| --- | --- | --- |
| `permission.disallowedTools` | 收紧（拒绝更多工具） | **跨层并集**：任一层声明即生效 |
| `permission.mode` | 会话级决定 | 最高优先级层决定；缺失时回落到低层 |
| `permission.allowedTools` | 放宽（免审批清单） | **最高优先级层整体决定**，不跨层合并 |
| `permission.autoApproveHighRisk` | 放宽 | 同上 |
| `permission.allowMediumRiskInAuto` | 放宽 | 同上 |
| `network.*` | 连接配置，非安全边界 | 按键合并 |
| `storage.*` | 数据落点，非安全边界 | 按键合并 |

## 规则

1. **拒绝类只增不减**：`disallowedTools` 取各层并集。这样「用户禁用了某个工具」不会被
   会话级传入的 `mode` 冲掉。
2. **放宽类不接受隐式继承**：`allowedTools` / `autoApproveHighRisk` / `allowMediumRiskInAuto`
   只读最高优先级层的那一份。低优先层的旧配置不会因为本次合并突然生效。
3. **`mode` 由最高层决定**：会话传入的 mode 优先；没有时回落到用户配置。
4. **`network` / `storage` 按键合并**：它们不构成权限边界，用户写了代理/证书/存储路径
   就应该生效。已知代价：用户配置了失效的 `caCertFile` 会让请求失败——这是配置本身
   的错误，与合并规则无关。
5. 其余放宽类字段的「整体替换」保持现状，**不**改成按键合并。

## 验收场景

- 用户配 `disallowedTools: ["Bash"]`，Desktop 传 `mode: "build"` → 合并后仍有 `["Bash"]`。
- 用户配 `autoApproveHighRisk: true`，Desktop 传 `mode: "build"` → 合并后**不含**该字段
  （不放宽）。
- 两层都声明 `disallowedTools` → 取并集，去重。
- 用户配 `network.httpProxy`，Desktop 传 `network.timeout` → 两者都在。
- 用户配 `storage.dir`，项目层不声明 → 保留用户值。

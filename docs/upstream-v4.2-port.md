# 上游 ZCode 4.2.0 移植清单

本文件记录从上游 `zai-org/ZCode` 4.2.0 同步到本仓库的范围、取舍与状态。
产品契约（无账号、无云订阅、数据目录改名）以 [yoyo-code-fork-spec.md](./yoyo-code-fork-spec.md) 为准。

> 第二轮修复（文件锁、git 快照加固、memory 权限、`uniq`、PDF 页数上限、workflow 授权、
> 主题、打开方式菜单等）见 [upstream-v4.2-fixes-port.md](./upstream-v4.2-fixes-port.md)。

| 项目     | 值                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------ |
| 参考上游 | [`82a618d4`](https://github.com/zai-org/ZCode/commit/82a618d43999f50b22115cfba5d602ec2c6b9e8b)（v4.2.0）     |
| 对照基线 | 上游 [`a4b4445`](https://github.com/zai-org/ZCode/commit/a4b4445141eb7d3b3e99eada9292775383bfc44e)（v4.0.0） |
| 本仓库   | 仅相关功能域逐块移植；两边自 `872ad960` 分叉，不能直接 merge                                                 |

## 本轮交付

| 功能             | 说明                                                                        | 规格                                                                              |
| ---------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| New Tab 启动器   | 新标签页搜索（文件 + 网址）、内置工具入口、最近打开的网站卡片               | [new-tab-launcher-spec.md](./ui/new-tab-launcher-spec.md)                         |
| 附件预览侧栏     | 输入框与已发送消息里的文本/PDF/视频/Office 附件在右侧面板文件预览中打开     | [attachment-preview-side-pane-spec.md](./ui/attachment-preview-side-pane-spec.md) |
| 附件预览判定共享 | `packages/shared/src/media-preview.ts` 统一 App 可点判定与 Agent 授权白名单 | 同上                                                                              |
| 浏览最近访问存储 | `browserRecentVisitsStore`，按工作区 + 远端连接隔离，最多 20 条/桶          | new-tab 规格                                                                      |

## 明确不移植（沿用既有排除）

- 语音能力。
- 登录 / OAuth / 账号体系、云服务账号、coding plan 套餐分组与云端订阅。
- 飞书 Bots、设备数据同步（data-sync）、OTLP/ARMS 遥测看板。
- 预装二进制工具链（preinstalled-tools）。
- 需要独立立项的子系统：工作流留白 `FillWorkflowHole`、server 远端、应用控制 `app-control`、
  手机远控 relay v2、按 scope 分库迁移、多宿主任务列表、settings-scope。
- 4.2.0 新增但本轮不做：Git 仓库级 Review / 按轮 Review、Chrome 扩展桥、托管 worktree 库存面板、
  新增语言包（es/hi/id/pt/tr）、内置供应商配置更新（Gemini 4 / GLM-5.4 / MiniMax M4 / TokenHub）、
  「Open file with ZCode」、feedback 隐私脱敏管线。它们不依赖本轮两个功能，后续按功能域单独移植。

## 已知差异

- **最近网站缩略图暂不采集**：上游用 `platform.captureBrowserGuestPage` 截图并缓存到 IndexedDB。
  本仓库当前没有该平台能力，卡片按 favicon → 地球图标回退；存储与缓存代码已就位，
  等截图能力移植后自动生效。
- **工具入口按本地能力裁剪**：上游工具区含 Files、Sites；本仓库没有对应侧栏标签，不伪造入口。
  现有入口为 Browser、Terminal、Review、Side conversation，开发者工具开启时追加调试入口。

## 验证

见两个功能规格的「验收」小节；命令级验证记录在实现提交说明中。

本轮实际执行：

| 检查          | 命令                                                                       | 结果                             |
| ------------- | -------------------------------------------------------------------------- | -------------------------------- |
| 类型检查      | `pnpm typecheck`                                                           | 通过                             |
| Lint          | `pnpm lint`                                                                | 0 error；139 warning 均为既有    |
| 架构检查      | `pnpm architecture:check --changed`                                        | 0 违规                           |
| 新增单测      | `npx tsx --test packages/ui/test/newTabAndAttachmentPreview.test.ts`       | 4 项通过                         |
| 运行时（Web） | `pnpm --filter @zcode/web dev` + `node packages/server/dist/entry-http.js` | 新标签页渲染、文件搜索与打开通过 |

运行时已确认：侧栏空态出现搜索框与「打开」工具区；输入 `README` 返回带相对路径的文件结果，
点击后在侧栏打开 `README.md` 预览。附件预览侧栏的运行时点击未覆盖：Web 草稿态没有附件入口，
且自动化环境无法向隐藏文件输入注入本地文件；相关逻辑由单测与类型检查覆盖，已如实记录。

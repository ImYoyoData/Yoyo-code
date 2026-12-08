# New Tab 启动器规格

来源：上游 ZCode 4.2.0 `packages/ui/src/new-tab-launcher/` 与 `docs/ui/side-pane-tabs.md`「New tab 增量内容」。
本文件是本仓库的产品契约：新增或修改行为前先更新本文件。

## 产品规则

新标签页（右侧面板的 `new-tab` 标签，以及面板没有任何可见标签时的空态）展示三块内容，顺序固定：

1. **搜索框**：与内容等宽。
   - 空输入聚焦时展示当前工作区最近网站与文件建议。
   - 输入后同时匹配网站标题 / URL，并查询当前工作区文件。
   - 结果下拉浮在页面之上，不推动布局；结果为图标 + 标题 + 弱化的 URL / 相对路径。
   - 支持上下键、Enter、Esc、外部点击；输入法组合期间不响应 Enter。
   - 文件查询显示加载、失败与重试；旧查询和旧工作区结果不得覆盖当前结果。
   - 显式 `http(s)://` 与本地端口地址提供「打开网站」项，不发起文件查询。
   - 裸域名形态可能也是文件名：必须等当前文件查询成功且无命中后，才提供网站项。
   - 同一工作区的一次搜索周期内，第一次无文件命中用 `refresh: true` 补查一次；
     后续输入等待这次补查完成并复用新索引，不逐字重扫。关闭搜索或切换工作区开启新周期。
   - 文件命中排在历史网站之前；查询中 Enter 不打开历史网站；查询失败不把裸文件名兜底成网址。
   - 本地地址默认 HTTP，普通域名 HTTPS；Windows 路径不识别成网址；不新增搜索引擎跳转。
2. **工具区**（标题「打开」）：宿主提供的内置入口，按宿主顺序渲染全部入口。
   - 本仓库入口：Browser、Terminal、Review、Side conversation；开发者工具开启时追加调试入口。
   - 办公模式隐藏 Terminal、Review；Side conversation 仅在存在 activeTaskId、非 mobileOverlay、
     非手机输入视口时显示。
   - Browser 在平台不支持时仍显示，点击提示当前环境不支持。
   - 点击入口沿用既有打开回调与标签复用规则；组件不拥有标签 registry。
3. **最近打开的网站**：仅当 `supportsBrowser` 且有历史时显示。
   - 默认显示 8 条，可展开 / 收起；1 列最多 3 条、2/3 列最多 6 条、4 列 8 条，随容器宽度即时切换。
   - 卡片展示缓存缩略图；无缩略图或加载失败时显示 favicon，再回退地球图标。
   - 支持移除单条记录，搜索下拉同步更新；移除最后一条后整个分区隐藏。
   - 卡片删除按钮 24×24、图标 16×16、全圆角、50% 黑色背景（悬停 65%），深浅主题一致。
   - 网格按启动器容器宽度响应：默认 1 列，24rem / 36rem / 48rem 分别为 2 / 3 / 4 列，每行最多 4 个。
   - 无历史时整个分区（含标题）隐藏。

## 状态所有者

| 状态                       | 所有者                                              | 说明                                                                       |
| -------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------- |
| 最近网站历史               | `packages/ui/src/store/browserRecentVisitsStore.ts` | 唯一来源；按 `workspaceKey + remoteSessionId` 分桶，最多 20 条/桶、50 个桶 |
| 历史写入                   | `browser-use/UnifiedBrowserView.tsx`                | 只在真实主框架导航提交时写入；标题/favicon 元数据更新不改变访问时间        |
| 搜索输入 / 焦点 / 展开状态 | `new-tab-launcher/NewTabSearch.tsx` 本地 state      | 不进入全局 store；关闭或卸载即丢弃                                         |
| 文件查询                   | `new-tab-launcher/useFileSearch.ts`                 | 调用注入的 `fileService.searchWorkspaceFiles`，携带 `workspaceIdentity`    |
| 标签注册表                 | `packages/ui/src/lib/workspaceSidePane.ts`          | `new-tab` 只是标签类型之一；启动器不创建标签                               |
| 打开 / 复用回调            | 宿主（`WorkspaceShellLayout` / `useAppPanels`）     | 组件只发打开意图                                                           |

## 接口

```ts
// new-tab-launcher/contract.ts
interface NewTabTool {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  onOpen: () => void;
}
interface NewTabLauncherProps {
  tools: NewTabTool[];
  workspacePath: string;
  workspaceIdentity?: string;
  workspaceKey: string;
  remoteSessionId?: string;
  ownerTaskId?: string | null;
  supportsBrowser: boolean;
  onOpenBrowserUrl: (url: string) => void;
  onOpenFile: (path: string) => void;
}
```

历史 store 对外只暴露：`getBrowserVisitScopeKey`、`useBrowserRecentVisits`、`readBrowserRecentVisits`、
`recordBrowserVisit`、`updateBrowserVisitMetadata`、`removeBrowserRecentVisit`、`updateBrowserVisitPreview`。

## 时序

```mermaid
flowchart TD
    Input[输入与焦点] --> Query[fileService.searchWorkspaceFiles]
    Input --> History[browserRecentVisitsStore 只读投影]
    Query --> Results[结果下拉]
    History --> Results
    History --> Recent[最近网站卡片]
    Results --> Open[宿主打开回调]
    Recent --> Open
    Open --> Tabs[workspaceSidePane 标签 owner]
    Navigation[真实主框架导航提交] --> History
```

## 边界

- 不新增最近文件记录，不汇总跨工作区历史，不同步桌面历史到手机。
- 不创建新工具，不新增显示偏好或数量上限；宿主给什么顺序就渲染什么顺序。
- 平台操作继续使用注入服务和既有回调；文件图标复用 `lib/fileDisplay`，不统一使用 Lucide 文件图标。
- 文案中英文国际化，主题使用现有 token，长标题 / 路径截断。
- 窄屏保留搜索和操作能力。

## 验收

1. 打开新标签页：顶部搜索框，下方「打开」工具区；有浏览器历史时出现「最近打开」。
2. 搜索文件名：显示文件结果与相对路径；点击打开右侧文件预览。
3. 搜索 `https://example.com`：只显示「打开网站」，不发起文件查询。
4. 搜索裸域名 `example.com`：文件查询完成且无命中后才出现网站项。
5. 文件查询失败：显示错误与重试；重试只强刷当前请求，不回退网址。
6. 切换到另一个工作区：搜索输入保留在当前组件实例内，旧查询结果不回写。
7. 浏览器访问两个页面后回到新标签页：最近网站按最近访问时间排序，可移除单条。
8. 最近网站无缩略图：显示 favicon；favicon 失败显示地球图标。
9. 办公模式：不显示 Terminal 与 Review；对话模式显示。
10. 容器拖窄：最近网站列数按 1 / 2 / 3 / 4 列切换，卡片不撑宽网格。
11. 中英文与深浅主题下标题、路径、URL 截断正常。

## 非目标

- 最近网站缩略图采集需要 `captureBrowserGuestPage`，本仓库暂未移植；卡片回退 favicon。
- 不提供「更多菜单」「眼睛开关」「自定义排序」等显示偏好。

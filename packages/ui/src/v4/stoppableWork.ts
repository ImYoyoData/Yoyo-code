/**
 * 活跃胶囊里「停止」入口的显示判定。
 *
 * 单独成模块（无 i18n、状态与组件依赖）便于 node:test 直接导入。判定本身就是安全边界：
 * 只在有唯一控制身份且未被标记为不可取消时才允许渲染停止按钮，宁可不能停也不能停错任务。
 */

export interface StoppableWorkItem {
  /** 唯一控制身份（workId ≡ taskId）。缺席表示没有可停的后台任务。 */
  controlWorkId?: string;
  /** 显式 false 才是不可停；缺省按可停处理（能停而不给按钮比反过来更糟）。 */
  cancellable?: boolean;
}

/**
 * 是否显示停止入口。
 *
 * @param item 带控制身份的活跃项（后台命令、工作流 run、子代理行）
 * @param hasHandler 宿主是否提供了取消回调
 */
export function canShowStopControl(
  item: StoppableWorkItem,
  hasHandler: boolean,
): boolean {
  return hasHandler && Boolean(item.controlWorkId) && item.cancellable !== false;
}

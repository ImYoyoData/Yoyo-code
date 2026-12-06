/**
 * Composer 思考档位滑杆的纯展示计算。
 *
 * 单独成模块（不引入 i18n、状态或组件）是为了让 node:test 能直接导入：
 * 组件层只消费这里的结果，展示口径不会因为换一个宿主而分叉。
 */

/** 档位条目：滑杆只需要值与展示文案，不依赖配置项的其它字段。 */
export interface ComposerThoughtLevel {
  value: string;
  label: string;
}

/**
 * 「关闭思考」的档位值。
 *
 * 与 `thoughtLevelOptions.ts` 的 NO_THOUGHT_LEVEL_VALUES 保持同一集合：那三个字母档
 * （low/medium/high）之外的关闭别名都算未开启思考。两处若不一致，滑杆会把关闭档
 * 当成一格填充。
 */
const OFF_LEVEL_VALUES = new Set([
  "disabled",
  "false",
  "no",
  "none",
  "nothink",
  "no-think",
  "no_think",
  "off",
]);

function isLevelOff(level: { value: string }): boolean {
  return OFF_LEVEL_VALUES.has(level.value.trim().toLowerCase());
}

/**
 * 滑杆的展示进度：只在「开启思考」的档位之间按位置计算百分比。
 *
 * 关闭思考的档位不占一格，所以选中它时进度归零、滑杆不填充；当前值不在目录里时
 * 同样返回 0（目录重读期间不残留上一个模型的填充）。
 */
export function getComposerThoughtDisplay(options: {
  levels: readonly ComposerThoughtLevel[];
  value: string;
}): { label: string; progress: number } {
  const current = options.levels.find((level) => level.value === options.value);
  const thinking = options.levels.filter((level) => !isLevelOff(level));
  const progress =
    current && !isLevelOff(current) && thinking.length > 0
      ? ((thinking.findIndex((level) => level.value === current.value) + 1) / thinking.length) * 100
      : 0;
  return { label: current?.label ?? "—", progress };
}

/** GLM FlashX 与 Highspeed 共用视觉；只按显示名称判定，避免误命中其他品牌。 */
export function isGlmHighspeedModel(name: string): boolean {
  return /glm/i.test(name) && /highspeed|flashx/i.test(name);
}

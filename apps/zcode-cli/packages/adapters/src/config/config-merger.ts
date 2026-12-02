// Config Merger - Merge configs by priority

import type {
  HookEventName,
  HookMatcherConfig,
  PluginOptionValues,
  RuntimeConfigPatch,
} from "@zcode/contracts";
import { ConfigScope, ConfigScopePriority } from "@zcode/contracts";

type PluginOptions = Record<string, PluginOptionValues>;

/**
 * Config source with priority info
 */
interface PrioritizedConfig {
  config: RuntimeConfigPatch;
  scope: ConfigScope;
  priority: number;
}

/**
 * Merge multiple configs by scope priority
 * Lower priority = applied first, higher priority = applied last (overwrites)
 */
export function mergeConfigs(...configs: PrioritizedConfig[]): RuntimeConfigPatch {
  // Sort by priority (ascending)
  const sorted = [...configs].sort((a, b) => a.priority - b.priority);

  const result: RuntimeConfigPatch = {};

  for (const { config: inputConfig, scope } of sorted) {
    const config =
      scope === ConfigScope.Project && inputConfig.plugins
        ? (() => {
            // Marketplace 是 Host User inventory 的目录配置，不属于 Workspace 项目配置。
            // 保留 schema 兼容旧文件，但不能让项目层字段进入 merged RuntimeConfig/catalog。
            const projectPlugins = { ...inputConfig.plugins };
            delete projectPlugins.extraKnownMarketplaces;
            return { ...inputConfig, plugins: projectPlugins };
          })()
        : inputConfig;
    const previousHooks = result.hooks;
    const previousPlugins = result.plugins;
    // 修复原因：下面的展开发生在 Object.assign 之后，那时 result.skillOverrides 已是本层的值，
    // 用户和项目各停用一个 skill 时只剩项目的那个。开关按路径合并，先留下低优先级层的值。
    // 其余嵌套字段（permission、network、storage 等）同样被整体替换，改动会改变权限与存储的
    // 生效规则，另行决定。规格：docs/project-config-safety-spec.md。
    const previousSkillOverrides = result.skillOverrides;
    const previousCommandOverrides = result.commandOverrides;
    // Object.assign 后 result.X 已是本层值，展开 result.X 等于丢弃低优先级层的其它键；
    // 这些字段按键合并是修复，必须先取到合并前的低优先级值。
    const previousModelStream = result.modelStream;
    const previousFeatures = result.features;
    const previousMemory = result.memory;
    const previousSkills = result.skills;
    const previousLogging = result.logging;
    const previousToolConcurrency = result.toolConcurrency;
    const previousModelAnomalyGuard = result.modelAnomalyGuard;
    const previousUi = result.ui;
    const previousPermission = result.permission;
    const previousStorage = result.storage;
    const previousNetwork = result.network;
    Object.assign(result, config);

    // Deep merge nested objects
    if (config.modelStream) {
      result.modelStream = { ...previousModelStream, ...config.modelStream };
    }
    // 权限按「收紧 / 放宽」分方向合并，不能一律按键合并，也不能一律整层替换：
    // - disallowedTools 是禁令，跨层取并集，避免被会话级 mode 冲掉；
    // - allowedTools / autoApproveHighRisk / allowMediumRiskInAuto 是放宽，只认最高层；
    // - mode 由最高层决定。
    // 规格：docs/config-nested-merge-security-spec.md。
    if (config.permission) {
      result.permission = mergePermissionConfig(previousPermission, config.permission);
    }
    // network / storage 不构成权限边界，按键合并让用户写的代理、证书、存储路径生效。
    if (config.storage) {
      result.storage = { ...previousStorage, ...config.storage };
    }
    if (config.network) {
      result.network = { ...previousNetwork, ...config.network };
    }
    if (config.features) {
      result.features = { ...previousFeatures, ...config.features };
    }
    if (config.memory) {
      result.memory = { ...previousMemory, ...config.memory };
    }
    if (config.mcp) {
      result.mcp = {
        ...result.mcp,
        ...config.mcp,
        servers: {
          ...result.mcp?.servers,
          ...config.mcp.servers,
        },
      };
    }
    if (config.plugins) {
      // Workspace Plugin 配置和 User Plugin 配置共用同一个 RuntimeConfig，不能让后一个
      // `plugins` 对象整体覆盖前一个来源；否则 Workspace 只声明一个插件时会丢掉 User
      // 的其它启用项和 options。enabledPlugins 按 pluginId、options 按 pluginId/option key
      // 合并，dirs 保留两层候选根目录，最终 resolver 再做去重和路径校验。
      result.plugins = {
        // Object.assign 已先把 result.plugins 指向当前高优先级层。若这里只展开
        // result.plugins，Workspace 仅写 options 时会把 User 层 dirs 整体丢掉，导致下一次
        // configure 连插件本身都无法发现。必须显式从 previousPlugins 开始构造。
        ...previousPlugins,
        ...config.plugins,
        ...(config.plugins.dirs
          ? {
              dirs: [...new Set([...(previousPlugins?.dirs ?? []), ...config.plugins.dirs])],
            }
          : {}),
        ...(config.plugins.enabledPlugins
          ? {
              enabledPlugins: {
                ...previousPlugins?.enabledPlugins,
                ...config.plugins.enabledPlugins,
              },
            }
          : {}),
        ...(config.plugins.extraKnownMarketplaces
          ? {
              extraKnownMarketplaces: {
                ...previousPlugins?.extraKnownMarketplaces,
                ...config.plugins.extraKnownMarketplaces,
              },
            }
          : {}),
        ...(config.plugins.options
          ? {
              options: mergePluginOptions(previousPlugins?.options, config.plugins.options),
            }
          : {}),
      };
    }
    if (config.skills) {
      result.skills = {
        ...previousSkills,
        ...config.skills,
      };
    }
    if (config.skillOverrides) {
      result.skillOverrides = {
        ...previousSkillOverrides,
        ...config.skillOverrides,
      };
    }
    if (config.commandOverrides) {
      result.commandOverrides = {
        ...previousCommandOverrides,
        ...config.commandOverrides,
      };
    }
    if (config.logging) {
      result.logging = { ...previousLogging, ...config.logging };
    }
    if (config.toolConcurrency) {
      result.toolConcurrency = { ...previousToolConcurrency, ...config.toolConcurrency };
    }
    if (config.modelAnomalyGuard) {
      result.modelAnomalyGuard = {
        ...previousModelAnomalyGuard,
        ...config.modelAnomalyGuard,
      };
    }
    if (config.hooks) {
      result.hooks = mergeHooksConfig(previousHooks, config.hooks);
    }
    if (config.ui) {
      result.ui = { ...previousUi, ...config.ui };
    }
  }

  return result;
}

function mergePluginOptions(
  current: PluginOptions | undefined,
  next: PluginOptions,
): PluginOptions {
  const merged: PluginOptions = { ...(current ?? {}) };
  for (const [pluginId, options] of Object.entries(next)) {
    merged[pluginId] = {
      ...(merged[pluginId] ?? {}),
      ...options,
    };
  }
  return merged;
}

function mergeHooksConfig(
  current: RuntimeConfigPatch["hooks"],
  next: NonNullable<RuntimeConfigPatch["hooks"]>,
): NonNullable<RuntimeConfigPatch["hooks"]> {
  const events: Partial<Record<HookEventName, HookMatcherConfig[]>> = {
    ...current?.events,
  };

  // project hooks 不能整体覆盖 user hooks，空的 project `enabled:false` 也不能
  // 关闭 user hooks。每个配置文件只控制自己的事件，因此仅在该来源启用时追加事件，
  // effective enabled 由任一已启用来源决定。
  if (next.enabled !== false) {
    for (const [eventName, matchers] of Object.entries(next.events ?? {}) as Array<
      [HookEventName, HookMatcherConfig[]]
    >) {
      if (!matchers) continue;
      events[eventName] = [...(events[eventName] ?? []), ...matchers];
    }
  }

  return {
    ...current,
    ...next,
    enabled: current?.enabled === true || next.enabled === true,
    events,
  };
}

/**
 * Get priority for a config scope
 */
export function getScopePriority(scope: ConfigScope): number {
  return ConfigScopePriority[scope];
}

/**
 * Create a prioritized config entry
 */
export function createPrioritizedConfig(
  config: RuntimeConfigPatch,
  scope: ConfigScope,
): PrioritizedConfig {
  return {
    config,
    scope,
    priority: getScopePriority(scope),
  };
}

type PermissionPatch = NonNullable<RuntimeConfigPatch["permission"]>;

/**
 * 权限配置按方向合并：
 * - `disallowedTools`（收紧）跨层并集，去重后保持首次出现顺序；
 * - 放宽类字段只取最高优先级层（本层 config）的一份；
 * - `mode` 由本层决定，缺失时回落到低优先级层。
 */
function mergePermissionConfig(
  previous: PermissionPatch | undefined,
  next: PermissionPatch,
): PermissionPatch {
  const disallowedTools = [
    ...new Set([...(previous?.disallowedTools ?? []), ...(next.disallowedTools ?? [])]),
  ];
  return {
    ...next,
    ...(disallowedTools.length > 0 ? { disallowedTools } : {}),
    mode: next.mode ?? previous?.mode,
  };
}

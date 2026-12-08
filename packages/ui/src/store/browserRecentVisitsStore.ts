import { useMemo } from "react";
import { create } from "zustand";
import { getSafeLocalStorage, readSafeLocalStorage } from "@/lib/browserEnvironment.js";
import {
  BROWSER_VISIT_STORAGE_KEY_PREFIX,
  isBrowserVisitRecord,
  isValidScopeKey,
  isTrackableBrowserVisitUrl,
  loadRecentVisits,
  MAX_RECENT_VISIT_SCOPES,
  MAX_RECENT_VISITS,
  newestVisitAt,
  normalizePersistedVisit,
  persistScopeVisits,
  removeLegacyVisit,
  removePersistedScope,
} from "@/store/browserRecentVisitPersistence.js";

export { isTrackableBrowserVisitUrl } from "@/store/browserRecentVisitPersistence.js";

/**
 * 浏览器最近访问历史（docs/ui/new-tab-launcher-spec.md「状态所有者」）。
 *
 * 唯一来源：New Tab 启动器与 Browser 标签都只读这个 store；写入只发生在真实主框架导航提交时
 * （UnifiedBrowserView）。按 `workspaceKey + remoteSessionId` 分桶：同一工作区的任务与草稿共享
 * 历史，不同工作区 / 远端连接互不串数据。
 *
 * 持久化只写元数据（url/title/favicon/lastVisitedAt）；缩略图走 browserVisitPreviewCache 的
 * IndexedDB，避免 localStorage 配额被截图吃掉。
 */

export interface BrowserVisitScope {
  workspaceKey: string;
  remoteSessionId?: string;
}

export interface BrowserVisitRecord {
  url: string;
  title: string;
  faviconUrl: string | null;
  lastVisitedAt: number;
  previewDataUrl?: string;
}

export interface BrowserRecentVisitsState {
  scopes: Record<string, BrowserVisitRecord[]>;
}

const EMPTY_VISITS: BrowserVisitRecord[] = [];

function handleRecentVisitsStorage(event: StorageEvent): void {
  const storage = getSafeLocalStorage();
  if (!storage || event.storageArea !== storage) return;
  if (event.key === null) {
    useBrowserRecentVisitsStore.setState({ scopes: {} });
    return;
  }
  if (!event.key.startsWith(BROWSER_VISIT_STORAGE_KEY_PREFIX)) return;
  const scopeKey = event.key.slice(BROWSER_VISIT_STORAGE_KEY_PREFIX.length);
  if (!isValidScopeKey(scopeKey)) return;
  const scopes = { ...useBrowserRecentVisitsStore.getState().scopes };
  if (event.newValue === null) {
    delete scopes[scopeKey];
  } else {
    try {
      const parsed: unknown = JSON.parse(event.newValue);
      const visits = Array.isArray(parsed)
        ? parsed
            .filter(isBrowserVisitRecord)
            .slice(0, MAX_RECENT_VISITS)
            .map((record) => {
              const visit = normalizePersistedVisit(record);
              const previous = scopes[scopeKey]?.find(
                (item) => item.url === visit.url && item.lastVisitedAt === visit.lastVisitedAt,
              );
              // storage 只携带元数据，标题变化不能清掉同一访问版本的本地图片。
              return previous?.previewDataUrl
                ? { ...visit, previewDataUrl: previous.previewDataUrl }
                : visit;
            })
        : [];
      if (visits.length > 0) scopes[scopeKey] = visits;
      else delete scopes[scopeKey];
    } catch {
      delete scopes[scopeKey];
    }
  }
  useBrowserRecentVisitsStore.setState({ scopes });
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", handleRecentVisitsStorage);
}

export const useBrowserRecentVisitsStore = create<BrowserRecentVisitsState>()(() => ({
  scopes: loadRecentVisits(),
}));

function updateScopes(
  update: (scopes: Record<string, BrowserVisitRecord[]>) => Record<string, BrowserVisitRecord[]>,
): void {
  const previous = useBrowserRecentVisitsStore.getState().scopes;
  const next = update(previous);
  const ranked = Object.entries(next).sort(
    (left, right) => newestVisitAt(right[1]) - newestVisitAt(left[1]),
  );
  const retained = ranked.slice(0, MAX_RECENT_VISIT_SCOPES);
  const scopes = Object.fromEntries(retained);
  const retainedKeys = new Set(retained.map(([scopeKey]) => scopeKey));
  for (const scopeKey of Object.keys(previous)) {
    if (!retainedKeys.has(scopeKey)) removePersistedScope(scopeKey);
  }
  useBrowserRecentVisitsStore.setState({ scopes });
  for (const [scopeKey, visits] of retained) {
    const previousVisits = previous[scopeKey] ?? [];
    if (
      visits !== previous[scopeKey] &&
      JSON.stringify(visits.map(normalizePersistedVisit)) !==
        JSON.stringify(previousVisits.map(normalizePersistedVisit))
    ) {
      persistScopeVisits(scopeKey, visits);
    }
  }
}

let previewCacheClearer: (() => Promise<void>) | null = null;

export function registerBrowserVisitPreviewCacheClearer(clear: () => Promise<void>): void {
  previewCacheClearer = clear;
}

export async function clearBrowserRecentVisits(): Promise<void> {
  useBrowserRecentVisitsStore.setState({ scopes: {} });
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
        (key): key is string => Boolean(key?.startsWith(BROWSER_VISIT_STORAGE_KEY_PREFIX)),
      );
      // 显式清空必须向设置页报告存储失败，不能仍显示成功。
      keys.forEach((key) => storage.removeItem(key));
    } catch (error) {
      throw error instanceof Error ? error : new Error(String(error));
    }
  }
  await previewCacheClearer?.();
}

export function getBrowserVisitScopeKey(scope: BrowserVisitScope): string | null {
  const workspaceKey = scope.workspaceKey.trim();
  if (!workspaceKey) return null;
  return JSON.stringify([workspaceKey, scope.remoteSessionId?.trim() ?? ""]);
}

export function readBrowserRecentVisits(scopeKey: string | null): BrowserVisitRecord[] {
  if (!scopeKey) return [];
  return useBrowserRecentVisitsStore.getState().scopes[scopeKey] ?? [];
}

export function removeBrowserRecentVisit(scopeKey: string | null, url: string): void {
  if (!scopeKey) return;
  const current = useBrowserRecentVisitsStore.getState().scopes[scopeKey];
  if (!current?.some((visit) => visit.url === url)) return;
  try {
    removeLegacyVisit(scopeKey, url);
  } catch {
    /* 存储不可用时仍更新内存。 */
  }
  updateScopes((scopes) => {
    const visits = current.filter((visit) => visit.url !== url);
    const next = { ...scopes };
    if (visits.length > 0) next[scopeKey] = visits;
    else delete next[scopeKey];
    return next;
  });
}

export function recordBrowserVisit(scopeKey: string | null, visit: BrowserVisitRecord): void {
  if (!scopeKey || !isTrackableBrowserVisitUrl(visit.url)) return;
  updateScopes((scopes) => {
    const current = scopes[scopeKey] ?? [];
    const existing = current.find((item) => item.url === visit.url);
    const next = [
      {
        ...visit,
        title: visit.title || existing?.title || "",
        faviconUrl: visit.faviconUrl ?? existing?.faviconUrl ?? null,
        previewDataUrl:
          existing?.lastVisitedAt === visit.lastVisitedAt ? existing.previewDataUrl : undefined,
      },
      ...current.filter((item) => item.url !== visit.url),
    ].slice(0, MAX_RECENT_VISITS);
    return { ...scopes, [scopeKey]: next };
  });
}

export function updateBrowserVisitMetadata(
  scopeKey: string | null,
  url: string,
  lastVisitedAt: number,
  metadata: Pick<BrowserVisitRecord, "title" | "faviconUrl">,
): void {
  if (!scopeKey) return;
  const scopes = useBrowserRecentVisitsStore.getState().scopes;
  const current = scopes[scopeKey];
  const existing = current?.find((item) => item.url === url);
  // 旧 tab 的标题和图标事件不能改写同 URL 的较新访问。
  if (!current || !existing || existing.lastVisitedAt !== lastVisitedAt) return;
  const title = metadata.title || existing.title;
  const faviconUrl = metadata.faviconUrl ?? existing.faviconUrl;
  // 内存展示保留页面原值；持久化归一化只在 updateScopes 写盘前比较，避免 data/file 图标更新被跳过。
  if (title === existing.title && faviconUrl === existing.faviconUrl) return;
  updateScopes((state) => ({
    ...state,
    [scopeKey]: current.map((item) => (item.url === url ? { ...item, title, faviconUrl } : item)),
  }));
}

export function useBrowserRecentVisits(scopeKey: string | null): BrowserVisitRecord[] {
  const selector = useMemo(
    () => (state: BrowserRecentVisitsState) =>
      scopeKey ? (state.scopes[scopeKey] ?? EMPTY_VISITS) : EMPTY_VISITS,
    [scopeKey],
  );
  return useBrowserRecentVisitsStore(selector);
}

export function readPersistedScopeVisits(scopeKey: string): BrowserVisitRecord[] {
  const value = readSafeLocalStorage(`${BROWSER_VISIT_STORAGE_KEY_PREFIX}${scopeKey}`);
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(isBrowserVisitRecord) : [];
  } catch {
    return [];
  }
}

// 缩略图缓存是可选增强：动态导入避免 store 与 IndexedDB 实现形成静态循环依赖。
if (typeof window !== "undefined") {
  void import("@/store/browserVisitPreviewCache.js")
    .then((module) => module.initializeBrowserVisitPreviewCache())
    .catch(() => {
      /* 无 IndexedDB 或缓存模块加载失败时只使用历史元数据。 */
    });
}

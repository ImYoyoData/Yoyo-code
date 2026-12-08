import { getSafeLocalStorage, writeSafeLocalStorage } from "@/lib/browserEnvironment.js";

/**
 * 最近访问历史的 localStorage 读写与 4.0 桶迁移。
 *
 * 旧版桶键是 `zcode-browser-recent-visits:[workspaceKey, remoteSessionId, sessionId]`；
 * 新版只保留工作区 + 远端连接两段。迁移保存成功后才删除旧桶，配额失败时保留原始历史。
 * 本模块不依赖 zustand store，便于单测。
 */

export interface PersistedBrowserVisitRecord {
  url: string;
  title: string;
  faviconUrl: string | null;
  lastVisitedAt: number;
  previewDataUrl?: string;
}

export const BROWSER_VISIT_STORAGE_KEY_PREFIX = "zcode-browser-recent-visits:";
export const MAX_RECENT_VISITS = 20;
export const MAX_RECENT_VISIT_SCOPES = 50;
const MAX_PERSISTED_FAVICON_URL_LENGTH = 2 * 1024;

function isHttpUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export function isTrackableBrowserVisitUrl(url: string): boolean {
  try {
    const protocol = new URL(url).protocol;
    return protocol === "http:" || protocol === "https:" || protocol === "file:";
  } catch {
    return false;
  }
}

export function normalizePersistedVisit(
  record: PersistedBrowserVisitRecord,
): PersistedBrowserVisitRecord {
  const faviconUrl = record.faviconUrl;
  const safeFaviconUrl =
    faviconUrl && faviconUrl.length <= MAX_PERSISTED_FAVICON_URL_LENGTH && isHttpUrl(faviconUrl)
      ? faviconUrl
      : null;
  // 大图只进异步缓存，历史元数据的 localStorage 不承载截图。
  const { previewDataUrl: _preview, ...metadata } = record;
  return { ...metadata, faviconUrl: safeFaviconUrl };
}

export function isBrowserVisitRecord(value: unknown): value is PersistedBrowserVisitRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Partial<PersistedBrowserVisitRecord>;
  return (
    typeof record.url === "string" &&
    isTrackableBrowserVisitUrl(record.url) &&
    typeof record.title === "string" &&
    (typeof record.faviconUrl === "string" || record.faviconUrl === null) &&
    typeof record.lastVisitedAt === "number" &&
    Number.isFinite(record.lastVisitedAt)
  );
}

export function newestVisitAt(visits: PersistedBrowserVisitRecord[]): number {
  return visits.reduce((latest, visit) => Math.max(latest, visit.lastVisitedAt), 0);
}

export function removePersistedScope(scopeKey: string): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    removeLegacyVisit(scopeKey);
    storage.removeItem(`${BROWSER_VISIT_STORAGE_KEY_PREFIX}${scopeKey}`);
  } catch {
    // 清理历史不能阻断浏览器主流程。
  }
}

// 迁移写入失败会留下旧任务桶；删除必须同时处理旧桶，否则下次启动会恢复已删网址。
export function removeLegacyVisit(scopeKey: string, url?: string): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
    (key): key is string => Boolean(key?.startsWith(BROWSER_VISIT_STORAGE_KEY_PREFIX)),
  );
  for (const key of keys) {
    try {
      const identity: unknown = JSON.parse(key.slice(BROWSER_VISIT_STORAGE_KEY_PREFIX.length));
      if (
        !Array.isArray(identity) ||
        identity.length !== 3 ||
        JSON.stringify(identity.slice(0, 2)) !== scopeKey
      )
        continue;
      if (url === undefined) {
        storage.removeItem(key);
      } else {
        const parsed: unknown = JSON.parse(storage.getItem(key) ?? "null");
        if (!Array.isArray(parsed)) continue;
        const retained = parsed.filter(
          (visit) => !isBrowserVisitRecord(visit) || visit.url !== url,
        );
        if (retained.length === parsed.length) continue;
        if (retained.length) storage.setItem(key, JSON.stringify(retained));
        else storage.removeItem(key);
      }
    } catch {
      // 单桶不可访问时继续清理其他桶；浏览器完全禁用存储时不能保证持久化删除。
    }
  }
}

export function loadRecentVisits(): Record<string, PersistedBrowserVisitRecord[]> {
  const storage = getSafeLocalStorage();
  if (!storage) return {};
  try {
    const merged: Record<string, PersistedBrowserVisitRecord[]> = {};
    const migrated = new Map<string, string[]>();
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
      (key): key is string => Boolean(key?.startsWith(BROWSER_VISIT_STORAGE_KEY_PREFIX)),
    );
    for (const key of keys) {
      try {
        const identity: unknown = JSON.parse(key.slice(BROWSER_VISIT_STORAGE_KEY_PREFIX.length));
        // 4.0 的桶是 [workspaceKey, remoteSessionId, sessionId]；新版只保留前两段。
        if (
          !Array.isArray(identity) ||
          ![2, 3].includes(identity.length) ||
          !identity.every((part) => typeof part === "string") ||
          !identity[0]?.trim()
        )
          continue;
        const scopeKey = JSON.stringify(identity.slice(0, 2));
        const parsed: unknown = JSON.parse(storage.getItem(key) ?? "null");
        if (!Array.isArray(parsed)) continue;
        const visits = [
          ...(merged[scopeKey] ?? []),
          ...parsed.filter(isBrowserVisitRecord).map(normalizePersistedVisit),
        ].sort((a, b) => b.lastVisitedAt - a.lastVisitedAt);
        const seen = new Set<string>();
        merged[scopeKey] = visits
          .filter((visit) => {
            if (seen.has(visit.url)) return false;
            seen.add(visit.url);
            return true;
          })
          .slice(0, MAX_RECENT_VISITS);
        if (identity.length === 3) migrated.set(scopeKey, [...(migrated.get(scopeKey) ?? []), key]);
      } catch {
        /* 单个损坏桶不影响其他工作区。 */
      }
    }
    const ranked = Object.entries(merged).sort((a, b) => newestVisitAt(b[1]) - newestVisitAt(a[1]));
    for (const [scopeKey, visits] of ranked) {
      try {
        // 保存成功后才删除旧任务桶，配额失败时保留原始历史供下次迁移。
        storage.setItem(BROWSER_VISIT_STORAGE_KEY_PREFIX + scopeKey, JSON.stringify(visits));
        for (const key of migrated.get(scopeKey) ?? []) storage.removeItem(key);
      } catch {
        /* 本次内存仍可展示。 */
      }
    }
    for (const [scopeKey] of ranked.slice(MAX_RECENT_VISIT_SCOPES)) removePersistedScope(scopeKey);
    return Object.fromEntries(
      ranked.slice(0, MAX_RECENT_VISIT_SCOPES).filter(([, visits]) => visits.length),
    );
  } catch {
    return {};
  }
}

export function persistScopeVisits(scopeKey: string, visits: PersistedBrowserVisitRecord[]): void {
  writeSafeLocalStorage(
    `${BROWSER_VISIT_STORAGE_KEY_PREFIX}${scopeKey}`,
    JSON.stringify(visits.slice(0, MAX_RECENT_VISITS).map(normalizePersistedVisit)),
  );
}

export function isValidScopeKey(scopeKey: string): boolean {
  try {
    const scope: unknown = JSON.parse(scopeKey);
    return (
      Array.isArray(scope) &&
      scope.length === 2 &&
      scope.every((part) => typeof part === "string") &&
      Boolean(scope[0]?.trim())
    );
  } catch {
    return false;
  }
}

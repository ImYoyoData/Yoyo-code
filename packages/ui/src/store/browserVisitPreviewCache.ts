import {
  readBrowserRecentVisits,
  readPersistedScopeVisits,
  registerBrowserVisitPreviewCacheClearer,
  useBrowserRecentVisitsStore,
  type BrowserVisitRecord,
} from "@/store/browserRecentVisitsStore.js";

/**
 * 最近访问缩略图缓存（docs/ui/new-tab-launcher-spec.md）。
 *
 * localStorage 只存历史元数据；截图放 IndexedDB，最多保留 100 张、单张 ≤48KB。
 * 新标签页卡片优先读内存里的 previewDataUrl，缺失时回退 favicon / 地球图标。
 * 当前仓库尚未移植 `captureBrowserGuestPage`，所以本模块只做「已有截图」的存取与清理，
 * 等截图能力接入后调用 `updateBrowserVisitPreview` 即可自动生效。
 */

const PREVIEW_LIMIT = 100;
const MAX_PREVIEW_LENGTH = 48 * 1024;

interface CachedPreview {
  key: string;
  scopeKey: string;
  url: string;
  lastVisitedAt: number;
  data: string;
}

export function isPreviewDataUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("data:image/jpeg;base64,") &&
    value.length <= MAX_PREVIEW_LENGTH
  );
}

let previewDatabase: Promise<IDBDatabase> | undefined;

function openPreviewDatabase(): Promise<IDBDatabase> {
  return (previewDatabase ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("zcode-browser-visit-previews", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("previews", { keyPath: "key" });
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => {
      previewDatabase = undefined;
      reject(request.error);
    };
  }));
}

function previewRows(): CachedPreview[] {
  return Object.entries(useBrowserRecentVisitsStore.getState().scopes)
    .flatMap(([scopeKey, visits]) =>
      visits
        .filter((visit) => isPreviewDataUrl(visit.previewDataUrl))
        .map((visit) => ({
          key: JSON.stringify([scopeKey, visit.url]),
          scopeKey,
          url: visit.url,
          lastVisitedAt: visit.lastVisitedAt,
          data: visit.previewDataUrl!,
        })),
    )
    .sort((a, b) => b.lastVisitedAt - a.lastVisitedAt)
    .slice(0, PREVIEW_LIMIT);
}

async function persistPreviewCache(clearAll = false): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const database = await openPreviewDatabase();
  await new Promise<void>((resolve, reject) => {
    // 在同一读写事务中读取共享缓存；窗口内快照看不到其他窗口新增的图片。
    const transaction = database.transaction("previews", "readwrite");
    const store = transaction.objectStore("previews");
    if (clearAll) store.clear();
    const request = clearAll ? null : store.getAll();
    if (request)
      request.onsuccess = () => {
        try {
          const previous = request.result as CachedPreview[];
          const scopes = new Map<string, BrowserVisitRecord[]>();
          const isCurrent = (row: CachedPreview) => {
            if (!scopes.has(row.scopeKey)) {
              scopes.set(row.scopeKey, readPersistedScopeVisits(row.scopeKey));
            }
            return scopes
              .get(row.scopeKey)!
              .some((visit) => visit.url === row.url && visit.lastVisitedAt === row.lastVisitedAt);
          };
          // storage 事件可能尚未送达；以持久化访问版本拒绝清理前的迟到写入。
          const local = previewRows().filter(isCurrent);
          const next = [
            ...local,
            ...previous.filter(
              (row) => isCurrent(row) && !local.some((item) => item.key === row.key),
            ),
          ]
            .sort((a, b) => b.lastVisitedAt - a.lastVisitedAt)
            .slice(0, PREVIEW_LIMIT);
          for (const row of previous)
            if (!next.some((item) => item.key === row.key)) store.delete(row.key);
          for (const row of next)
            if (
              !previous.some(
                (old) =>
                  old.key === row.key &&
                  old.data === row.data &&
                  old.lastVisitedAt === row.lastVisitedAt,
              )
            )
              store.put(row);
        } catch {
          transaction.abort();
        }
      };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Preview transaction aborted"));
  });
}

async function initializePreviewCache(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  try {
    const database = await openPreviewDatabase();
    const rows = await new Promise<CachedPreview[]>((resolve, reject) => {
      const request = database.transaction("previews").objectStore("previews").getAll();
      request.onsuccess = () => resolve(request.result as CachedPreview[]);
      request.onerror = () => reject(request.error);
    });
    for (const row of rows) {
      const visit = readBrowserRecentVisits(row.scopeKey).find((item) => item.url === row.url);
      if (visit && !visit.previewDataUrl && visit.lastVisitedAt === row.lastVisitedAt)
        updateBrowserVisitPreview(row.scopeKey, row.url, row.lastVisitedAt, row.data);
    }
    const persist = () => {
      void persistPreviewCache().catch(() => {
        /* 缓存失败不阻断导航；显式清空仍向调用方报告失败。 */
      });
    };
    useBrowserRecentVisitsStore.subscribe(persist);
    persist();
  } catch {
    /* 无存储权限时继续使用图标。 */
  }
}

export function updateBrowserVisitPreview(
  scopeKey: string | null,
  url: string,
  lastVisitedAt: number,
  data: string,
): void {
  if (!scopeKey || !isPreviewDataUrl(data)) return;
  const current = readBrowserRecentVisits(scopeKey);
  const visit = current.find((item) => item.url === url);
  // 截图属于发起时的访问，删除/重新访问后迟到的结果不能复活旧页面。
  if (!visit || visit.lastVisitedAt !== lastVisitedAt || visit.previewDataUrl === data) return;
  useBrowserRecentVisitsStore.setState((state) => ({
    scopes: {
      ...state.scopes,
      [scopeKey]: current.map((item) =>
        item === visit ? { ...item, previewDataUrl: data } : item,
      ),
    },
  }));
}

/** 由 browserRecentVisitsStore 动态导入后调用；注册清理入口并开始同步缓存。 */
export function initializeBrowserVisitPreviewCache(): void {
  registerBrowserVisitPreviewCacheClearer(() => persistPreviewCache(true));
  void initializePreviewCache();
}

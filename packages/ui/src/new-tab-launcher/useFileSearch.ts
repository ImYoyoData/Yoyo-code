import { logger } from "@/logger.js";
import { useEffect, useRef, useState } from "react";
import type { WorkspaceFileEntry } from "@zcode/shared";
import { useServices } from "@/hooks/useServices.js";
import { resolveWebUrl } from "@/new-tab-launcher/newTabUrl.js";

/**
 * 新标签页文件搜索（docs/ui/new-tab-launcher-spec.md）。
 *
 * 一次「打开周期」只补查一次：第一次无命中用 refresh: true 绕过未过期的索引；
 * 后续输入等待同一份补查完成，再查询自己的结果，不逐字全量重扫。
 * 查询、工作区或关闭状态变化后，旧请求的迟到结果不得回写。
 */

interface SearchState {
  key: string;
  files: WorkspaceFileEntry[];
  status: "loading" | "ready" | "error";
}

interface SearchCycle {
  scope: string;
  service: ReturnType<typeof useServices>["fileService"];
  retry: number;
  refresh: Promise<WorkspaceFileEntry[]> | null;
}

export function useFileSearch(
  query: string,
  workspacePath: string,
  workspaceIdentity: string | undefined,
  enabled: boolean,
) {
  const { fileService } = useServices();
  const [retry, setRetry] = useState(0);
  const cycleRef = useRef<SearchCycle | null>(null);
  const scope = JSON.stringify([workspacePath, workspaceIdentity]);
  const key = JSON.stringify([query, workspacePath, workspaceIdentity, enabled, retry]);
  const [state, setState] = useState<SearchState | null>(null);
  const active =
    enabled &&
    Boolean(query && workspacePath) &&
    !/^https?:\/\//i.test(query) &&
    !resolveWebUrl(query, false);
  useEffect(() => {
    if (!enabled) {
      cycleRef.current = null;
      setState(null);
      return;
    }
    if (cycleRef.current?.scope !== scope || cycleRef.current.service !== fileService) {
      cycleRef.current = { scope, service: fileService, retry, refresh: null };
    }
    const cycle = cycleRef.current;
    const forceRefresh = cycle.retry !== retry;
    cycle.retry = retry;
    if (!active) {
      setState(null);
      return;
    }
    let current = true;
    const read = async (refresh: boolean) =>
      (
        await fileService.searchWorkspaceFiles({
          rootPath: workspacePath,
          workspaceIdentity,
          query,
          limit: 12,
          ...(refresh ? { refresh: true } : {}),
        })
      ).filter((file) => file.type === "file");
    const search = async () => {
      try {
        // 重试只消费当前请求；不能用永久递增的计数器把后续每次输入都变成强刷。
        if (forceRefresh) {
          cycle.refresh = read(true);
          const files = await cycle.refresh;
          if (current) setState({ key, files, status: "ready" });
          return;
        }
        // 一次打开周期只补查一次；新文本等待同一次刷新，再查询自己的结果。
        // 失败也保留这次请求，直到显式重试，避免错误后输入继续触发扫描或网址回退。
        if (cycle.refresh) await cycle.refresh;
        if (!current) return;
        let files = await read(false);
        if (!current) return;
        if (!files.length && !cycle.refresh) {
          cycle.refresh = read(true);
          files = await cycle.refresh;
        }
        // 查询或工作区切换后，首查和补查的迟到结果都不能覆盖当前 scope。
        if (current) setState({ key, files, status: "ready" });
      } catch (error) {
        if (!current) return;
        logger.warn("[new-tab-search] query failed", { workspaceIdentity, error });
        setState({ key, files: [], status: "error" });
      }
    };
    void search();
    return () => {
      current = false;
    };
  }, [active, enabled, fileService, key, query, retry, scope, workspaceIdentity, workspacePath]);
  return {
    files: active && state?.key === key ? state.files : [],
    status: !active ? "ready" : state?.key === key ? state.status : "loading",
    retry: () => setRetry((value) => value + 1),
  };
}

/**
 * 网址识别：显式 http(s)、本地端口地址，或（allowBareDomain 时）裸域名。
 * Windows 盘符路径不识别成网址；不新增搜索引擎跳转。
 */
export { resolveWebUrl } from "@/new-tab-launcher/newTabUrl.js";

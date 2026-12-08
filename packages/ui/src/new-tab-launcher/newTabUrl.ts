/**
 * 新标签页网址识别（docs/ui/new-tab-launcher-spec.md）。
 *
 * 显式 http(s)、本地端口地址，或（allowBareDomain 时）裸域名识别为网址。
 * Windows 盘符路径不识别成网址；不新增搜索引擎跳转。
 */
export function resolveWebUrl(input: string, allowBareDomain = true): string | null {
  const value = input.trim();
  if (!value || /\s/.test(value) || /^[a-z]:[\\/]/i.test(value)) return null;
  const explicit = /^https?:\/\//i.test(value);
  const local = /^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])(?=[:/?#]|$)/i.test(value);
  if (
    !explicit &&
    !local &&
    (!allowBareDomain || !/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?=[:/?#]|$)/i.test(value))
  )
    return null;
  try {
    const url = new URL(explicit ? value : `${local ? "http" : "https"}://${value}`);
    return url.hostname &&
      !url.username &&
      !url.password &&
      ["http:", "https:"].includes(url.protocol)
      ? url.href
      : null;
  } catch {
    return null;
  }
}

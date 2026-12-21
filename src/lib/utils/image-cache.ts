const MAX_CACHED = 600
const loadedUrls = new Set<string>()

/** 已经完整解码过的地址记下来：组件重建时直接按已加载态挂载，不再走调度与淡入。 */
export function imageCached(url: string): boolean {
  return loadedUrls.has(url)
}

export function rememberImage(url: string): void {
  if (!url) return
  if (loadedUrls.has(url)) return
  loadedUrls.add(url)
  if (loadedUrls.size > MAX_CACHED) {
    const oldest = loadedUrls.values().next().value
    if (oldest) loadedUrls.delete(oldest)
  }
}

export function forgetImage(url: string): void {
  loadedUrls.delete(url)
}

/**
 * 图像资源地址。
 *
 * 走主进程注册的 briar 协议：渲染层只拿到一个普通 URL，真正的读盘与
 * 缩略图生成都在主进程完成。v 取修改时间，图换了地址就换，不必清缓存。
 */
const mediaBase = /Windows/i.test(navigator.userAgent)
  ? 'http://briar.localhost/media?'
  : 'briar://localhost/media?'

export function mediaUrl(path: string, width: number, version?: number): string {
  const search = new URLSearchParams({ src: path, w: String(Math.round(width)) })
  if (version) search.set('v', String(Math.round(version)))
  return `${mediaBase}${search.toString()}`
}

export function noteMediaUrl(scope: 'notes' | 'journal', path: string, width = 0): string {
  const search = new URLSearchParams({ scope, src: path })
  if (width > 0) search.set('w', String(Math.round(width)))
  return `${mediaBase}${search.toString()}`
}

export function musicMediaUrl(path: string): string {
  const search = new URLSearchParams({ scope: 'music', src: path })
  return `${mediaBase}${search.toString()}`
}

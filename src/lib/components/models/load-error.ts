/** 把加载失败压成一句能看懂的话：原始异常传给用户没有意义。 */
export function loadErrorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/DRACOLoader|draco/i.test(message)) return '该模型用了 Draco 压缩，暂不支持'
  if (/KTX2|Meshopt/i.test(message)) return '该模型用了压缩纹理或网格，暂不支持'
  if (/Failed to fetch|NetworkError|fetch for/i.test(message)) return '读不到模型或它的配套资源'
  if (/Unexpected token|JSON|parse/i.test(message)) return '该文件不是有效的 glTF'
  if (/404|403/i.test(message)) return '模型引用的资源不在所选目录里'
  return message.slice(0, 120)
}

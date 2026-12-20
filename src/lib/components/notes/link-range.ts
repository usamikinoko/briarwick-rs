/**
 * 裸链接的边界。
 *
 * GFM 的自动链接把协议之后直到空白前的整段都算进地址，中文说明紧跟在后面时
 * 会被一起吞掉（`https://a.com/x，接着说`）。这里在第一个「不可能是地址」的
 * 字符处截断，再把句末的标点退掉，链接就只包住真正的地址。
 */

const HEAD = /^https?:\/\//i

/** 地址里不会出现的字符：空白、CJK、全角标点、Markdown 自己的界符。 */
const BREAK =
  /[\s\u2000-\u206f\u3000-\u303f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef<>"`^{}|\\[\]]/

/** 句末标点：紧贴着地址但属于句子，不算进链接。 */
const TRAIL = /[.,;:!?'"*_~]/

/** 这一段里的 `)` 比 `(` 多，说明最后那个括号是外面句子的。 */
function closesOutside(text: string, end: number): boolean {
  let depth = 0
  for (let index = 0; index < end; index += 1) {
    if (text[index] === '(') depth += 1
    else if (text[index] === ')') depth -= 1
  }
  return depth < 0
}

/** 链接占前多少个字符；不是 http(s) 地址、或截断后没有主机名时返回 0。 */
export function webLinkLength(text: string): number {
  if (!HEAD.test(text)) return 0

  const cut = text.search(BREAK)
  let end = cut < 0 ? text.length : cut

  for (;;) {
    const last = text[end - 1]
    if (!last) break
    if (TRAIL.test(last) || (last === ')' && closesOutside(text, end))) {
      end -= 1
      continue
    }
    break
  }

  return /^https?:\/\/[^\s/?#]+/i.test(text.slice(0, end)) ? end : 0
}

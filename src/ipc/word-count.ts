/**
 * 正文字数的口径。
 *
 * 词数沿用写作者的习惯：每个汉字算一个词，连续的字母数字算一个词，数字与英文
 * 单词不会被拆成一堆单字；字符数按非空白字符算。文件头的 front matter 先剥掉，
 * 否则 `aliases:` 一长条也算写作。两套目录、看板与编辑区共用这一份实现。
 */
export interface TextCount {
  readonly words: number
  readonly chars: number
}

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g
const WORD = /[A-Za-z0-9][A-Za-z0-9'’\-]*/g
const SPACE = /\s+/g

function stripFrontMatter(text: string): string {
  if (!text.startsWith('---')) return text
  const match = /^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/.exec(text)
  return match ? text.slice(match[0].length) : text
}

export function countText(text: string): TextCount {
  const body = stripFrontMatter(text)
  const cjk = body.match(CJK)
  const words = body.match(WORD)

  return {
    words: (cjk ? cjk.length : 0) + (words ? words.length : 0),
    chars: body.replace(SPACE, '').length
  }
}

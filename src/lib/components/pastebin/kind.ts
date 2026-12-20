import type { PastebinKind } from '@ipc/contract'

interface KindMeta {
  readonly label: string
  /** 列表与编辑器里的徽标配色，浅底深字，与开发日志的标签同一套观感。 */
  readonly badge: string
  /** 新建时的说明文案。 */
  readonly hint: string
  /** 密钥类内容用等宽字体，避免 0/O、1/l 混在一起读串。 */
  readonly mono: boolean
}

/** 分类顺序即编辑器里分段按钮的顺序：文本最常用，密钥放最后。 */
export const PASTEBIN_KINDS: readonly PastebinKind[] = ['text', 'prompt', 'key']

export const KIND_META: Record<PastebinKind, KindMeta> = {
  text: {
    label: '文本',
    badge: 'border-line bg-muted text-muted-foreground',
    hint: '零散的文字、命令、路径',
    mono: false
  },
  prompt: {
    label: '提示词',
    badge: 'border-sky-200 bg-sky-50 text-sky-700',
    hint: '写给模型的 Prompt',
    mono: false
  },
  key: {
    label: '密钥',
    badge: 'border-amber-200 bg-amber-50 text-amber-700',
    hint: 'API Key、Token 等凭据',
    mono: true
  }
}

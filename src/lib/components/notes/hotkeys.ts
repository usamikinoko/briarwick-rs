import type { EditorView } from '@codemirror/view'
import { notesPrefs } from '$lib/stores/notes-prefs.svelte'
import { rememberUsage } from '$lib/stores/usage.svelte'
import {
  bulletList,
  fence,
  heading,
  insertLink,
  insertRule,
  insertTable,
  orderedList,
  quote,
  taskList
} from './commands'
import { applyHighlight, toggleInline } from './format'
import { toggleSourceMode } from './live-preview'

/**
 * 语法快捷键。
 *
 * 一张表同时管三件事：编辑器里绑哪几个键、工具栏气泡里显示什么、设置页列出哪些项。
 * 表里写的是默认值，用户在设置页改过的落在界面状态里，按 id 覆盖；空串表示解绑。
 * 键名用 CodeMirror 的写法（`Mod-Shift-x`），显示时再翻成 Ctrl/Alt 那一套。
 *
 * 默认键位以 Ctrl+字母 为主：行内语法占不带 Shift 的那一层，块级语法占
 * Ctrl+Shift 那一层，同一枚字母在两层的含义对得上（E 行内代码 / Shift+E 代码块）。
 * 让开的字母是系统与常用软件的固定键位：C/V/X/Z/Y/A/S/N/O/P/F/R/W/Q，以及
 * 会撞上开发者工具的 Ctrl+Shift+C/I/J；无序列表避开 Ctrl+Shift+U，那是
 * CodeMirror 自己的「撤销选区」。任务列表用 Ctrl+L，清单里最常用的那一条。
 */
export interface NoteHotkey {
  readonly id: string
  readonly label: string
  /** 设置页的分组标题。 */
  readonly group: string
  readonly key: string
  readonly run: (view: EditorView) => boolean
}

const INLINE = '行内'
const BLOCK = '块级'
const VIEW = '视图'

export const NOTE_HOTKEYS: readonly NoteHotkey[] = [
  { id: 'strong', label: '加粗', group: INLINE, key: 'Mod-b', run: (view) => toggleInline(view, 'strong') },
  { id: 'italic', label: '斜体', group: INLINE, key: 'Mod-i', run: (view) => toggleInline(view, 'em') },
  { id: 'strike', label: '删除线', group: INLINE, key: 'Mod-Shift-x', run: (view) => toggleInline(view, 'strike') },
  { id: 'code', label: '行内代码', group: INLINE, key: 'Mod-e', run: (view) => toggleInline(view, 'code') },
  { id: 'highlight', label: '黄色高亮', group: INLINE, key: 'Mod-Shift-h', run: (view) => applyHighlight(view, 'yellow') },
  { id: 'link', label: '插入链接', group: INLINE, key: 'Mod-k', run: insertLink },
  { id: 'h1', label: '标题 1', group: BLOCK, key: 'Mod-1', run: (view) => heading(view, 1) },
  { id: 'h2', label: '标题 2', group: BLOCK, key: 'Mod-2', run: (view) => heading(view, 2) },
  { id: 'h3', label: '标题 3', group: BLOCK, key: 'Mod-3', run: (view) => heading(view, 3) },
  { id: 'h4', label: '标题 4', group: BLOCK, key: 'Mod-4', run: (view) => heading(view, 4) },
  { id: 'h5', label: '标题 5', group: BLOCK, key: 'Mod-5', run: (view) => heading(view, 5) },
  { id: 'h6', label: '标题 6', group: BLOCK, key: 'Mod-6', run: (view) => heading(view, 6) },
  { id: 'codeblock', label: '代码块', group: BLOCK, key: 'Mod-Shift-e', run: fence },
  { id: 'quote', label: '引用', group: BLOCK, key: 'Mod-Shift-q', run: quote },
  { id: 'bullet', label: '无序列表', group: BLOCK, key: 'Mod-Shift-b', run: bulletList },
  { id: 'ordered', label: '有序列表', group: BLOCK, key: 'Mod-Shift-o', run: orderedList },
  { id: 'task', label: '任务列表', group: BLOCK, key: 'Mod-l', run: taskList },
  { id: 'table', label: '插入表格', group: BLOCK, key: 'Mod-Shift-t', run: insertTable },
  { id: 'rule', label: '分割线', group: BLOCK, key: '', run: insertRule },
  { id: 'source', label: '源码模式', group: VIEW, key: 'Mod-/', run: toggleSourceMode }
]

export const HOTKEY_GROUPS: readonly string[] = [INLINE, BLOCK, VIEW]

const DEFAULTS = new Map(NOTE_HOTKEYS.map((item) => [item.id, item.key]))

/** 某个命令当前生效的键名；没改过就是表里的默认值。 */
export function chordOf(id: string): string {
  const saved = notesPrefs.hotkeys[id]
  return saved === undefined ? (DEFAULTS.get(id) ?? '') : saved
}

/** 整张表按当前值拍平成一份，覆盖表因此永远完整，读的时候不必再合并默认值。 */
function snapshot(): Record<string, string> {
  const table: Record<string, string> = {}
  for (const item of NOTE_HOTKEYS) table[item.id] = chordOf(item.id)
  return table
}

/**
 * 改一个键。同一个键已经给了别的命令时，那条先解绑，避免两处抢同一个组合。
 *
 * 只把和默认值不一样的项落盘：以后版本调了默认键，没动过的那几条能跟着变。
 */
export function assignHotkey(id: string, chord: string): void {
  const table = snapshot()
  if (chord) {
    for (const item of NOTE_HOTKEYS) {
      if (item.id !== id && table[item.id] === chord) table[item.id] = ''
    }
  }
  table[id] = chord

  const overrides: Record<string, string> = {}
  for (const item of NOTE_HOTKEYS) {
    const value = table[item.id] ?? ''
    if (value !== item.key) overrides[item.id] = value
  }
  rememberUsage({ noteHotkeys: overrides })
}

/** 全部回到默认：清掉覆盖表即可。 */
export function resetHotkeys(): void {
  rememberUsage({ noteHotkeys: {} })
}

const NAMED: Record<string, string> = {
  ' ': 'Space',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Enter: 'Enter'
}

/**
 * 键盘事件 → 键名。
 *
 * 只认带 Ctrl/Cmd 或 Alt 的组合：单键会把正常打字挡掉。Shift 跟着主键一起记，
 * 方便和 CodeMirror 的写法对上；`-` 这种会拆坏键名的直接不收。
 */
export function chordFromEvent(event: KeyboardEvent): string | null {
  const named = NAMED[event.key]
  const base = named ?? (event.key.length === 1 ? event.key.toLowerCase() : '')
  if (!base || base === '-') return null
  if (!event.ctrlKey && !event.metaKey && !event.altKey) return null

  const parts: string[] = []
  if (event.ctrlKey || event.metaKey) parts.push('Mod')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')
  parts.push(base)
  return parts.join('-')
}

/** 键名 → 界面上的写法；空串表示没绑，调用处自己决定怎么提示。 */
export function chordLabel(chord: string): string {
  if (!chord) return ''
  return chord
    .split('-')
    .map((part) => {
      if (part === 'Mod') return 'Ctrl'
      return part.length === 1 ? part.toUpperCase() : part
    })
    .join('+')
}

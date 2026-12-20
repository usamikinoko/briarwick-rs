import type { EditorState } from '@codemirror/state'
import { headingLevelAt, hasInline, highlightColorAt } from './format'
import type { HighlightColor } from './highlight'
import { sourceMode } from './live-preview'

/**
 * 工具栏要读的编辑器状态。
 *
 * 选区一动就要重读一次，所以只装六个布尔/数字字段：整份对象够小，
 * 值没变时连一次组件重渲染都不必发生。
 */
export interface NoteFormat {
  readonly strong: boolean
  readonly em: boolean
  readonly strike: boolean
  readonly code: boolean
  readonly level: number
  readonly color: HighlightColor | null
  readonly source: boolean
}

export const EMPTY_FORMAT: NoteFormat = {
  strong: false,
  em: false,
  strike: false,
  code: false,
  level: 0,
  color: null,
  source: false
}

/** 读一次当前选区上的语法状态。 */
export function readFormat(state: EditorState): NoteFormat {
  return {
    strong: hasInline(state, 'strong'),
    em: hasInline(state, 'em'),
    strike: hasInline(state, 'strike'),
    code: hasInline(state, 'code'),
    level: headingLevelAt(state),
    color: highlightColorAt(state),
    source: state.field(sourceMode)
  }
}

export function sameFormat(left: NoteFormat, right: NoteFormat): boolean {
  return (
    left.strong === right.strong &&
    left.em === right.em &&
    left.strike === right.strike &&
    left.code === right.code &&
    left.level === right.level &&
    left.color === right.color &&
    left.source === right.source
  )
}

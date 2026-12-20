import type { BlockContext, LeafBlock, LeafBlockParser, MarkdownConfig } from '@lezer/markdown'

/**
 * 任务项的第三种状态。
 *
 * GFM 只认 `[ ]` 与 `[x]`，`[-]` 在它的解析器眼里就是一段普通文字；这里补一个
 * 只匹配 `[-]` 的叶子解析器，让它的语法树形状与另外两种完全一致（ListItem 下
 * 长出 Task + TaskMarker），渲染层因此不必为它单写一套逻辑。
 */
export type TaskState = 'todo' | 'done' | 'abandoned'

export function taskStateOf(text: string): TaskState {
  if (/\[[xX]\]/.test(text)) return 'done'
  if (/\[-\]/.test(text)) return 'abandoned'
  return 'todo'
}

/** 与 GFM 里那份同名解析器同形：把 `[?]` 之后的正文按行内语法继续解析。 */
class AbandonedTaskParser implements LeafBlockParser {
  nextLine(): boolean {
    return false
  }

  finish(cx: BlockContext, leaf: LeafBlock): boolean {
    cx.addLeafElement(
      leaf,
      cx.elt('Task', leaf.start, leaf.start + leaf.content.length, [
        cx.elt('TaskMarker', leaf.start, leaf.start + 3),
        ...cx.parser.parseInline(leaf.content.slice(3), leaf.start + 3)
      ])
    )
    return true
  }
}

/**
 * 只认 `[-]`，`[ ]` / `[x]` 仍然交给 GFM 那条：两条解析器都挂在 SetextHeading
 * 之后，先跑的那条不匹配就返回 null，不会互相抢。
 */
export const abandonedTask: MarkdownConfig = {
  parseBlock: [
    {
      name: 'AbandonedTaskList',
      leaf: (cx, leaf) =>
        /^\[-\][ \t]/.test(leaf.content) && cx.parentType().name === 'ListItem'
          ? new AbandonedTaskParser()
          : null,
      after: 'SetextHeading'
    }
  ]
}

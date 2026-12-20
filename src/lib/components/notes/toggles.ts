import { StateEffect, StateField } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

/**
 * 编辑器的两个整篇开关。
 *
 * 整篇源码（Ctrl+/）与图像布局（设置页）都会改变块级装饰的有无，而装饰层与
 * 块控件是两份独立的状态，各自都要读到它们，所以单独放在这里。
 */

/** 整篇源码模式：Ctrl+/ 在「实时渲染」与「源码」之间来回。 */
export const toggleSource = StateEffect.define<null>()

export const sourceMode = StateField.define<boolean>({
  create: () => false,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(toggleSource)) return !value
    }
    return value
  }
})

/** 供快捷键调用：只发一个效果，装饰层自己会整篇重算。 */
export function toggleSourceMode(view: EditorView): boolean {
  view.dispatch({ effects: toggleSource.of(null) })
  return true
}

/** 图像布局的总开关由设置页拨；改了要立刻作用到眼前这篇，所以也走状态字段。 */
export const setImageLayout = StateEffect.define<boolean>()

export const imageLayoutOn = StateField.define<boolean>({
  create: () => true,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setImageLayout)) return effect.value
    }
    return value
  }
})

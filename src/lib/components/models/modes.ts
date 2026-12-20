import { Box, Gem, Grid3x3, Palette, type LucideIcon } from 'lucide-solid'

export type DisplayMode = 'material' | 'wireframe' | 'normal' | 'clay'

export interface DisplayModeItem {
  readonly id: DisplayMode
  readonly label: string
  readonly icon: LucideIcon
}

/** 一个按钮轮着走完四种看法：原材质、线框、法线、白模。 */
export const DISPLAY_MODES: readonly DisplayModeItem[] = [
  { id: 'material', label: '材质预览', icon: Gem },
  { id: 'wireframe', label: '线框', icon: Grid3x3 },
  { id: 'normal', label: '法线', icon: Palette },
  { id: 'clay', label: '白模', icon: Box }
]

export function modeItem(mode: DisplayMode): DisplayModeItem {
  return DISPLAY_MODES.find((item) => item.id === mode) ?? DISPLAY_MODES[0]
}

export function nextMode(mode: DisplayMode): DisplayMode {
  const index = DISPLAY_MODES.findIndex((item) => item.id === mode)
  return DISPLAY_MODES[(index + 1) % DISPLAY_MODES.length].id
}

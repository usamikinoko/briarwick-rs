import { EyeOff, Grid3x3, Square, type LucideIcon } from 'lucide-solid'
import type { GroundKind } from './ground'

export interface GroundModeItem {
  readonly id: GroundKind
  readonly label: string
  readonly icon: LucideIcon
}

export const GROUND_MODES: readonly GroundModeItem[] = [
  { id: 'grid', label: '网格地面', icon: Grid3x3 },
  { id: 'solid', label: '纯色地面', icon: Square },
  { id: 'none', label: '隐藏地面', icon: EyeOff }
]

export function groundItem(mode: GroundKind): GroundModeItem {
  return GROUND_MODES.find((item) => item.id === mode) ?? GROUND_MODES[0]
}

export function nextGround(mode: GroundKind): GroundKind {
  const index = GROUND_MODES.findIndex((item) => item.id === mode)
  return GROUND_MODES[(index + 1) % GROUND_MODES.length].id
}

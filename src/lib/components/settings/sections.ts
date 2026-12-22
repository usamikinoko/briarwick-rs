import {
  BookOpen,
  ClipboardList,
  Feather,
  Image as ImageIcon,
  LayoutDashboard,
  Music,
  Palette,
  ScrollText,
  SlidersHorizontal,
  WandSparkles,
  type LucideIcon
} from 'lucide-solid'
import type { SettingsSectionId } from '@ipc/contract'

export interface SettingsSection {
  readonly id: SettingsSectionId
  readonly label: string
  readonly icon: LucideIcon
}

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { id: 'general', label: '综合', icon: SlidersHorizontal },
  { id: 'appearance', label: '外观', icon: Palette },
  { id: 'dashboard', label: '全量看板', icon: LayoutDashboard },
  { id: 'notes', label: '知识仓库', icon: BookOpen },
  { id: 'journal', label: '流年碎记', icon: Feather },
  { id: 'music', label: '音乐播放', icon: Music },
  { id: 'image', label: '图像管理', icon: ImageIcon },
  { id: 'imaging', label: '图像编辑', icon: WandSparkles },
  { id: 'pastebin', label: '贴文简仓', icon: ClipboardList },
  { id: 'logs', label: '日志监控', icon: ScrollText }
]

export function sectionLabel(id: SettingsSectionId): string {
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.label ?? ''
}

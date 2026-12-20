import type { Component } from 'solid-js'
import {
  BookOpen,
  Box,
  ClipboardList,
  Feather,
  Image,
  LayoutDashboard,
  NotebookPen,
  ScrollText,
  Settings,
  WandSparkles
} from 'lucide-solid'
import type { LucideProps } from 'lucide-solid'

export type PageId =
  | 'workspace'
  | 'images'
  | 'imaging'
  | 'models'
  | 'notes'
  | 'journal'
  | 'pastebin'
  | 'logs'
  | 'settings'
  | 'dashboard'
  | 'changelog'

export interface NavItem {
  readonly id: PageId
  readonly label: string
  readonly icon: Component<LucideProps>
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'dashboard', label: '全局总览', icon: LayoutDashboard },
  { id: 'notes', label: '知识仓库', icon: BookOpen },
  { id: 'journal', label: '流年碎记', icon: Feather },
  { id: 'images', label: '图库管理', icon: Image },
  { id: 'imaging', label: '图像编辑', icon: WandSparkles },
  { id: 'models', label: '模型展示', icon: Box },
  { id: 'pastebin', label: '剪贴板库', icon: ClipboardList },
  { id: 'logs', label: '日志监控', icon: ScrollText }
]

export const SPECIAL_ITEMS: readonly NavItem[] = [
  { id: 'changelog', label: '更新日志', icon: NotebookPen },
  { id: 'settings', label: '设置', icon: Settings }
]

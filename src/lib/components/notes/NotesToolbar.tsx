import type { EditorView } from '@codemirror/view'
import {
  Bold,
  BookOpenText,
  Check,
  ChevronRight,
  Code,
  Ellipsis,
  Eye,
  Italic,
  Link2,
  SquareCode,
  Strikethrough
} from 'lucide-solid'
import { createMemo, For, Show } from 'solid-js'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'
import { Tooltip } from '$lib/components/ui/tooltip'
import { displayName, type NotesStore, type NoteTab } from '$lib/stores/notes.svelte'
import { heading, insertLink } from './commands'
import { applyHighlight, clearHeading, toggleInline } from './format'
import { chordLabel, chordOf } from './hotkeys'
import { HIGHLIGHT_COLORS, type HighlightColor } from './highlight'
import { toggleSourceMode } from './live-preview'
import ToolButton from './ToolButton'
import type { NoteFormat } from './toolbar-state'

export default function NotesToolbar(props: {
  store: NotesStore
  tab: NoteTab
  view: EditorView | null
  format: NoteFormat
  tocOpen: boolean
  onToggleToc: () => void
}) {
  const crumb = createMemo(() => {
    const root = props.store.root.replace(/[\\/]+$/, '')
    const path = props.tab.path.replace(/[\\/]+$/, '')
    const relative =
      root && path.toLowerCase().startsWith(root.toLowerCase()) ? path.slice(root.length) : path
    const parts = relative.split(/[\\/]/).filter(Boolean)
    return {
      root: props.store.rootName,
      dirs: parts.slice(0, -1),
      file: displayName(parts[parts.length - 1] ?? props.tab.name)
    }
  })

  const fullPath = createMemo(() =>
    [crumb().root, ...crumb().dirs, crumb().file].filter(Boolean).join(' / ')
  )

  function run(command: (target: EditorView) => boolean): void {
    const target = props.view
    if (!target) return
    command(target)
    target.focus()
  }

  function restoreFocus(open: boolean): void {
    if (open) return
    requestAnimationFrame(() => {
      const active = document.activeElement
      if (!active || active === document.body || active.closest('.note-toolbar')) props.view?.focus()
    })
  }

  function setHeading(level: number): void {
    run((target) => (level === 0 ? clearHeading(target) : heading(target, level)))
  }

  function paint(color: HighlightColor | null): void {
    run((target) => applyHighlight(target, color))
  }

  return (
    <div class="note-toolbar">
      <Tooltip label={fullPath()} class="note-crumb">
        <BookOpenText class="note-crumb__icon" />
        <Show when={crumb().root}>
          <span class="note-crumb__part">{crumb().root}</span>
        </Show>
        <For each={crumb().dirs}>
          {(dir) => (
            <>
              <ChevronRight class="note-crumb__sep" />
              <span class="note-crumb__part">{dir}</span>
            </>
          )}
        </For>
        <ChevronRight class="note-crumb__sep" />
        <span class="note-crumb__file">{crumb().file}</span>
      </Tooltip>

      <div class="note-tools" role="toolbar" aria-label="文本格式">
        <DropdownMenu.Root onOpenChange={restoreFocus}>
          <Tooltip
            label={props.format.level > 0 ? `标题 ${props.format.level}` : '标题级别'}
          >
            <DropdownMenu.Trigger
              type="button"
              class="note-tool"
              data-active={props.format.level > 0}
              aria-label={props.format.level > 0 ? `标题 ${props.format.level}` : '标题级别'}
              onMouseDown={(event: MouseEvent) => event.preventDefault()}
            >
              <span class="note-tool__glyph">H</span>
            </DropdownMenu.Trigger>
          </Tooltip>
          <DropdownMenu.Content class="max-h-[288px] w-[132px] overflow-y-auto">
            <For each={[0, 1, 2, 3, 4, 5, 6]}>
              {(level) => (
                <DropdownMenu.Item
                  class="justify-between gap-3 px-2.5"
                  onSelect={() => setHeading(level)}
                >
                  <span>{level === 0 ? '正文' : `标题 ${level}`}</span>
                  <Show when={props.format.level === level}>
                    <Check class="size-3.5 text-primary" strokeWidth={2.6} />
                  </Show>
                </DropdownMenu.Item>
              )}
            </For>
          </DropdownMenu.Content>
        </DropdownMenu.Root>

        <span class="note-tools__sep"></span>

        <ToolButton
          label="加粗"
          shortcut={chordLabel(chordOf('strong'))}
          active={props.format.strong}
          disabled={!props.view}
          onclick={() => run((target) => toggleInline(target, 'strong'))}
        >
          <Bold />
        </ToolButton>

        <ToolButton
          label="斜体"
          shortcut={chordLabel(chordOf('italic'))}
          active={props.format.em}
          disabled={!props.view}
          onclick={() => run((target) => toggleInline(target, 'em'))}
        >
          <Italic />
        </ToolButton>

        <ToolButton
          label="删除线"
          shortcut={chordLabel(chordOf('strike'))}
          active={props.format.strike}
          disabled={!props.view}
          onclick={() => run((target) => toggleInline(target, 'strike'))}
        >
          <Strikethrough />
        </ToolButton>

        <span class="note-tools__sep"></span>

        <ToolButton
          label="行内代码"
          shortcut={chordLabel(chordOf('code'))}
          active={props.format.code}
          disabled={!props.view}
          onclick={() => run((target) => toggleInline(target, 'code'))}
        >
          <Code />
        </ToolButton>

        <ToolButton
          label="链接"
          shortcut={chordLabel(chordOf('link'))}
          disabled={!props.view}
          onclick={() => run((target) => insertLink(target))}
        >
          <Link2 />
        </ToolButton>

        <DropdownMenu.Root onOpenChange={restoreFocus}>
          <Tooltip label="背景高亮">
            <DropdownMenu.Trigger
              type="button"
              class="note-tool note-tool--mark"
              data-active={props.format.color !== null}
              aria-label="背景高亮"
              onMouseDown={(event: MouseEvent) => event.preventDefault()}
            >
              <span class="note-tool__glyph">A</span>
              <span
                class="note-tool__bar"
                style={{
                  background: `var(--md-hl-${props.format.color ?? 'yellow'})`
                }}
              ></span>
            </DropdownMenu.Trigger>
          </Tooltip>
          <DropdownMenu.Content class="w-[152px]">
            <For each={HIGHLIGHT_COLORS}>
              {(entry) => (
                <DropdownMenu.Item
                  class="justify-start gap-2 px-2"
                  onSelect={() => paint(entry.name)}
                >
                  <span
                    class="size-3 shrink-0 rounded-[3px]"
                    style={{ background: `var(--md-hl-${entry.name})` }}
                  ></span>
                  <span>{entry.label}</span>
                  <Show when={props.format.color === entry.name}>
                    <Check class="ml-auto size-3.5 shrink-0 text-primary" strokeWidth={2.6} />
                  </Show>
                </DropdownMenu.Item>
              )}
            </For>
            <div class="my-1 h-px bg-line/60"></div>
            <DropdownMenu.Item class="justify-start gap-2 px-2" onSelect={() => paint(null)}>
              <span class="size-3 shrink-0 rounded-[3px] border border-line/80"></span>
              <span>清除高亮</span>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>

      <div class="note-controls">
        <ToolButton
          label={props.format.source ? '实时渲染' : '源码模式'}
          shortcut={chordLabel(chordOf('source'))}
          active={props.format.source}
          disabled={!props.view}
          onclick={() => run((target) => toggleSourceMode(target))}
        >
          <Show when={props.format.source} fallback={<SquareCode />}>
            <Eye />
          </Show>
        </ToolButton>

        <DropdownMenu.Root onOpenChange={restoreFocus}>
          <Tooltip label="更多">
            <DropdownMenu.Trigger
              type="button"
              class="note-tool"
              aria-label="更多"
              onMouseDown={(event: MouseEvent) => event.preventDefault()}
            >
              <Ellipsis />
            </DropdownMenu.Trigger>
          </Tooltip>
          <DropdownMenu.Content class="w-[164px]">
            <DropdownMenu.CheckboxItem
              checked={props.tocOpen}
              onCheckedChange={() => props.onToggleToc()}
              class="justify-start"
            >
              悬浮目录
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>
    </div>
  )
}

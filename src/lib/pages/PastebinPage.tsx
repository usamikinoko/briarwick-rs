import { createSignal, onCleanup, onMount } from 'solid-js'
import type { PastebinDraft, PastebinEntry } from '@ipc/contract'
import { Copy, Pin, PinOff, Plus, Trash } from 'lucide-solid'
import PastebinEditor, { type PastebinEditorHandle } from '$lib/components/pastebin/PastebinEditor'
import PastebinList from '$lib/components/pastebin/PastebinList'
import { Button } from '$lib/components/ui/button'
import { askConfirm } from '$lib/stores/dialog.svelte'
import { route } from '$lib/stores/route.svelte'
import { contextMenu, type ContextMenuEntry } from '$lib/stores/context-menu.svelte'
import {
  copyPastebinText,
  createPastebin,
  deletePastebin,
  loadPastebin,
  pastebin,
  selectPastebin,
  setPastebinQuery,
  togglePastebinPin,
  updatePastebin
} from '$lib/stores/pastebin.svelte'

export default function PastebinPage() {
  const [creating, setCreating] = createSignal(false)
  let editor: PastebinEditorHandle | null = null
  const active = () => pastebin.active
  let switching = false

  async function saveDraft(draft: PastebinDraft, silent: boolean): Promise<boolean> {
    if (creating()) {
      const created = await createPastebin(draft)
      if (!created) return false
      setCreating(false)
      selectPastebin(created.id)
      return true
    }

    const entry = pastebin.active
    if (!entry) return false
    return updatePastebin(entry.id, draft, silent)
  }

  async function startNew(): Promise<void> {
    if (switching) return
    switching = true
    try {
      await editor?.saveNow(true)
      setCreating(true)
      selectPastebin(null)
    } finally {
      switching = false
    }
  }

  async function selectEntry(id: string): Promise<void> {
    if (switching || (!creating() && id === pastebin.activeId)) return
    switching = true
    try {
      await editor?.saveNow(true)
      setCreating(false)
      selectPastebin(id)
    } finally {
      switching = false
    }
  }

  let removing = false

  async function removeEntry(entry: PastebinEntry): Promise<void> {
    if (removing) return
    removing = true
    try {
      const confirmed = await askConfirm({
        title: '删除贴文',
        message: `「${entry.title}」将被永久删除，无法恢复。`,
        confirmText: '删除',
        danger: true
      })
      if (confirmed) await deletePastebin(entry.id)
    } finally {
      removing = false
    }
  }

  function entryMenu(entry: PastebinEntry): ContextMenuEntry[] {
    return [
      { label: '复制内容', icon: Copy, onSelect: () => void copyPastebinText(entry.content) },
      {
        label: entry.pinned ? '取消置顶' : '置顶',
        icon: entry.pinned ? PinOff : Pin,
        onSelect: () => void togglePastebinPin(entry)
      },
      { label: '删除贴文', icon: Trash, onSelect: () => void removeEntry(entry) }
    ]
  }

  function onKeydown(event: KeyboardEvent): void {
    if (route.active !== 'pastebin' || !(event.ctrlKey || event.metaKey)) return

    const key = event.key.toLowerCase()
    if (key === 's') {
      event.preventDefault()
      void editor?.saveNow(true)
    } else if (key === 'n') {
      event.preventDefault()
      void startNew()
    }
  }

  onMount(() => {
    void loadPastebin()
    window.addEventListener('keydown', onKeydown)
  })

  onCleanup(() => {
    window.removeEventListener('keydown', onKeydown)
    void editor?.saveNow(true)
  })

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="贴文简仓">
      <header class="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line px-4">
        <div class="flex items-baseline gap-2">
          <h1 class="text-base font-semibold leading-6 text-foreground">贴文简仓</h1>
          <span class="text-[14px] text-muted-foreground">
            {pastebin.total} 条{pastebin.query ? ` · 筛选出 ${pastebin.filtered.length} 条` : ''}
          </span>
        </div>

        <Button
          variant="solid"
          size="icon"
          class="shrink-0"
          tooltip="新建贴文（Ctrl+N）"
          aria-label="新建贴文"
          onClick={() => void startNew()}
        >
          <Plus class="size-[18px]" strokeWidth={2.2} />
        </Button>
      </header>

      <div class="flex min-h-0 flex-1">
        <PastebinList
          entries={pastebin.filtered}
          activeId={creating() ? null : pastebin.activeId}
          query={pastebin.query}
          creating={creating()}
          onQuery={setPastebinQuery}
          onSelect={(id) => void selectEntry(id)}
          onMenu={(entry, event) => contextMenu.show(event, entryMenu(entry))}
        />

        <PastebinEditor
          entry={active()}
          creating={creating()}
          onSave={saveDraft}
          onDelete={() => {
            const entry = active()
            if (entry) void removeEntry(entry)
          }}
          onCopy={(text) => void copyPastebinText(text)}
          onPin={() => {
            const entry = active()
            if (entry) void togglePastebinPin(entry)
          }}
          onReady={(handle) => {
            editor = handle
          }}
        />
      </div>
    </section>
  )
}

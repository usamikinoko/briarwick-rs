import type { PastebinDraft, PastebinEntry, PastebinKind } from '@ipc/contract'
import { ClipboardList, Copy, Pin, Trash } from 'lucide-solid'
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { registerFlush } from '$lib/bridge/flush'
import { cn } from '$lib/utils/cn'
import { formatDateTime, formatRelative } from './format'
import { KIND_META, PASTEBIN_KINDS } from './kind'

export interface PastebinEditorHandle {
  saveNow: (silent?: boolean) => Promise<boolean>
}

const AUTO_SAVE_MS = 900

export default function PastebinEditor(props: {
  entry?: PastebinEntry | null
  creating?: boolean
  onSave: (draft: PastebinDraft, silent: boolean) => Promise<boolean>
  onDelete: () => void
  onCopy: (text: string) => void
  onPin: () => void
  onReady?: (handle: PastebinEditorHandle) => void
}) {
  const [title, setTitle] = createSignal('')
  const [content, setContent] = createSignal('')
  const [kind, setKind] = createSignal<PastebinKind>('text')
  const [saving, setSaving] = createSignal(false)
  const [area, setArea] = createSignal<HTMLTextAreaElement | null>(null)

  let synced: string | null = null

  createEffect(() => {
    const key = props.entry ? props.entry.id : props.creating ? '__new__' : null
    if (key === synced) return
    synced = key
    setTitle(props.entry?.title ?? '')
    setContent(props.entry?.content ?? '')
    setKind(props.entry?.kind ?? 'text')
  })

  createEffect(() => {
    if (!props.creating) return
    requestAnimationFrame(() => area()?.focus())
  })

  const dirty = createMemo(() => {
    if (props.creating) return title().trim().length > 0 || content().length > 0 || kind() !== 'text'
    if (!props.entry) return false
    const titleChanged = title().trim().length > 0 && title().trim() !== props.entry.title
    return titleChanged || content() !== props.entry.content || kind() !== props.entry.kind
  })

  const canSave = createMemo(() => dirty() && content().trim().length > 0 && !saving())

  let savingPromise: Promise<boolean> | null = null

  async function saveNow(silent = false): Promise<boolean> {
    while (savingPromise) {
      const ok = await savingPromise
      if (!ok) return false
    }
    if (!canSave()) return false
    setSaving(true)
    const draft = { title: title().trim(), content: content(), kind: kind() }
    const task = props
      .onSave(draft, silent)
      .catch(() => false)
      .finally(() => {
        savingPromise = null
        setSaving(false)
      })
    savingPromise = task
    return task
  }

  onMount(() => {
    const release = registerFlush(() => saveNow(true))
    props.onReady?.({ saveNow })
    onCleanup(release)
  })

  createEffect(() => {
    if (!props.entry || !dirty() || !content().trim() || saving()) return
    const timer = setTimeout(() => void saveNow(true), AUTO_SAVE_MS)
    onCleanup(() => clearTimeout(timer))
  })

  return (
    <Show
      when={props.entry || props.creating}
      fallback={
        <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <ClipboardList class="size-9 text-muted-foreground/30" strokeWidth={1.3} />
          <div>
            <p class="text-[16px] font-semibold text-foreground">贴文简仓</p>
            <p class="mx-auto mt-1 max-w-80 text-[14px] leading-6 text-muted-foreground">
              把常用的 Prompt、密钥、命令片段存在这里，随取随用；左侧选中即可查看，右上角新建。
            </p>
          </div>
        </div>
      }
    >
      <div class="flex min-h-0 min-w-0 flex-1 flex-col">
        <div class="flex shrink-0 items-center gap-2.5 px-4 py-3">
          <input
            class="h-8 min-w-0 flex-1 border-0 bg-transparent p-0 text-[16px] font-semibold leading-6 text-foreground outline-none placeholder:font-medium placeholder:text-muted-foreground/60"
            placeholder="标题（留空则取正文首行）"
            value={title()}
            onInput={(event) => setTitle(event.currentTarget.value)}
            maxlength="80"
            spellcheck="false"
            autocomplete="off"
            aria-label="贴文标题"
          />

          <div class="flex shrink-0 items-center gap-1.5">
            <Button
              size="icon"
              variant="ghost"
              tooltip="复制内容"
              disabled={!content().trim()}
              onClick={() => props.onCopy(content())}
            >
              <Copy class="size-[18px]" strokeWidth={1.9} />
            </Button>

            <Show when={props.entry}>
              {(entry) => (
                <>
                  <Button
                    size="icon"
                    variant="ghost"
                    tooltip={entry().pinned ? '取消置顶' : '置顶'}
                    onClick={props.onPin}
                  >
                    <Pin
                      class={`size-[18px] ${entry().pinned ? 'text-primary' : ''}`}
                      strokeWidth={1.9}
                    />
                  </Button>

                  <Button
                    size="icon"
                    variant="ghost"
                    class="hover:text-destructive"
                    tooltip="删除贴文"
                    onClick={props.onDelete}
                  >
                    <Trash class="size-[18px]" strokeWidth={1.9} />
                  </Button>
                </>
              )}
            </Show>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-4 border-y border-line/70 px-4 py-2.5">
          <div class="flex items-center gap-1 rounded-[4px] bg-muted/60 p-1" role="group" aria-label="贴文分类">
            <For each={PASTEBIN_KINDS}>
              {(value) => (
                <button
                  type="button"
                  class={cn(
                    'flex h-8 items-center rounded-[4px] px-3 text-[14px] font-medium leading-none transition-[background-color,color,box-shadow] duration-150 ease-out',
                    kind() === value
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                  aria-pressed={kind() === value}
                  onClick={() => setKind(value)}
                >
                  {KIND_META[value].label}
                </button>
              )}
            </For>
          </div>

          <span class="truncate text-[14px] text-muted-foreground">{KIND_META[kind()].hint}</span>

          <span class="ml-auto shrink-0 text-[14px] text-muted-foreground">
            {saving() ? '保存中…' : dirty() ? '未保存' : props.entry ? '已保存' : ''}
          </span>
        </div>

        <textarea
          ref={(element) => setArea(element)}
          value={content()}
          onInput={(event) => setContent(event.currentTarget.value)}
          class={cn(
            'min-h-0 flex-1 resize-none bg-transparent px-5 py-4 text-foreground outline-none placeholder:text-muted-foreground/60',
            KIND_META[kind()].mono ? 'font-mono text-[14px] leading-6' : 'text-[15px] leading-6'
          )}
          placeholder={KIND_META[kind()].mono
            ? '在这里粘贴密钥，例如 sk-…'
            : '在这里粘贴文本或 Prompt…'}
          spellcheck="false"
          aria-label="贴文内容"
        ></textarea>

        <div class="flex h-11 shrink-0 items-center justify-between gap-3 border-t border-line px-5">
          <p class="truncate text-[14px] leading-5 text-muted-foreground">
            {content().length} 字
            {props.entry
              ? ` · 创建于 ${formatDateTime(props.entry.createdAt)} · 更新于 ${formatRelative(props.entry.updatedAt)}`
              : ' · 尚未保存'}
          </p>

          <div class="flex shrink-0 items-center gap-2.5">
            <span class="text-[14px] text-muted-foreground">Ctrl/⌘ S</span>
            <Button
              variant={dirty() ? 'solid' : 'outline'}
              size="sm"
              class="min-w-14"
              disabled={!canSave()}
              onClick={() => void saveNow(false)}
            >
              {saving() ? '保存中' : props.creating ? '保存贴文' : '保存'}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  )
}

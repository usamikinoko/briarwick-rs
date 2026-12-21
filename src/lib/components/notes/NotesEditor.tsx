import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { drawSelection, EditorView, keymap, lineNumbers } from '@codemirror/view'
import { countText, type TextCount } from '@ipc/word-count'
import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js'
import { registerFlush } from '$lib/bridge/flush'
import type { NoteTab, NotesStore } from '$lib/stores/notes.svelte'
import { notesPrefs } from '$lib/stores/notes-prefs.svelte'
import { blankLines } from './blank-line'
import { indent, insertImage } from './commands'
import { NOTE_HOTKEYS, chordOf } from './hotkeys'
import { linkClicks } from './links'
import { imageLayoutOn, livePreview, setImageLayout, sourceMode } from './live-preview'
import NotesOutline from './NotesOutline'
import NotesStats from './NotesStats'
import NotesToolbar from './NotesToolbar'
import { abandonedTask } from './task-marker'
import { EMPTY_FORMAT, readFormat, sameFormat, type NoteFormat } from './toolbar-state'

export default function NotesEditor(props: {
  store: NotesStore
  tab: NoteTab
  onChange: (path: string, content: string) => void
  onSave: (path: string) => Promise<boolean> | void
}) {
  let host: HTMLDivElement | undefined
  const [ready, setReady] = createSignal(false)
  const [view, setView] = createSignal<EditorView | null>(null)
  let mounted: string | null = null
  const [format, setFormat] = createSignal<NoteFormat>(EMPTY_FORMAT)
  const [outlineTick, setOutlineTick] = createSignal(0)
  const [stats, setStats] = createSignal<TextCount>({ words: 0, chars: 0 })

  const cache = new Map<string, { state: EditorState; scroll: number }>()

  const numbering = new Compartment()
  let numberingOn = notesPrefs.lineNumbers

  const shortcuts = new Compartment()
  let shortcutState = ''

  let pushed = ''
  let unsynced = false
  let syncTimer: ReturnType<typeof setTimeout> | null = null
  const SYNC_DELAY_MS = 180

  let outlineTimer: ReturnType<typeof setTimeout> | null = null
  const OUTLINE_DELAY_MS = 120

  function queueOutline(): void {
    if (outlineTimer) return
    outlineTimer = setTimeout(() => {
      outlineTimer = null
      setOutlineTick((value) => value + 1)
    }, OUTLINE_DELAY_MS)
  }

  function numberingOf(on: boolean): Extension {
    return on ? lineNumbers() : []
  }

  function keymapOf(path: string): Extension {
    const chords = NOTE_HOTKEYS.map((item) => ({ key: chordOf(item.id), run: item.run })).filter(
      (binding) => binding.key
    )

    return keymap.of([
      { key: 'Mod-s', run: () => (flush(), void props.onSave(path), true) },
      ...chords,
      { key: 'Tab', run: (target) => indent(target) },
      { key: 'Shift-Tab', run: (target) => indent(target, true) },
      ...defaultKeymap,
      ...historyKeymap
    ])
  }

  function flush(): void {
    if (syncTimer) {
      clearTimeout(syncTimer)
      syncTimer = null
    }
    const editor = view()
    if (!unsynced || !mounted || !editor) return

    unsynced = false
    pushed = editor.state.doc.toString()
    setStats(countText(pushed))
    props.onChange(mounted, pushed)
  }

  function schedule(): void {
    unsynced = true
    if (!syncTimer) syncTimer = setTimeout(flush, SYNC_DELAY_MS)
  }

  let attaching = false

  async function attachImages(files: readonly File[], target: EditorView): Promise<void> {
    if (attaching) return
    attaching = true
    try {
      for (const file of files) {
        const path = await props.store.pasteImage(await file.arrayBuffer())
        if (path) insertImage(target, path)
      }
    } finally {
      attaching = false
      target.focus()
    }
  }

  function extensions(path: string): Extension[] {
    return [
      history(),
      drawSelection(),
      numbering.of(numberingOf(notesPrefs.lineNumbers)),
      shortcuts.of(keymapOf(path)),
      markdown({ base: markdownLanguage, extensions: [abandonedTask] }),
      livePreview(props.store.scope),
      blankLines,
      linkClicks,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ spellcheck: 'false', 'aria-label': '笔记正文' }),
      EditorView.domEventHandlers({
        blur: () => {
          flush()
          return false
        },
        paste: (event, target) => {
          const files = [...(event.clipboardData?.files ?? [])].filter((file) =>
            file.type.startsWith('image/')
          )
          if (files.length === 0) return false
          event.preventDefault()
          void attachImages(files, target)
          return true
        }
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          schedule()
          queueOutline()
        }
        if (
          update.docChanged ||
          update.selectionSet ||
          update.state.field(sourceMode) !== update.startState.field(sourceMode)
        ) {
          const next = readFormat(update.state)
          setFormat((previous) => (sameFormat(next, previous) ? previous : next))
        }
      })
    ]
  }

  function build(next: NoteTab): EditorState {
    return EditorState.create({ doc: next.content, extensions: extensions(next.path) })
  }

  function switchTo(next: NoteTab): void {
    const editor = view()
    if (!editor) return
    flush()

    if (mounted) {
      cache.set(mounted, { state: editor.state, scroll: editor.scrollDOM.scrollTop })
    }

    const cached = cache.get(next.path)
    const state = cached && cached.state.doc.toString() === next.content ? cached.state : build(next)
    editor.setState(state)
    applyNumbering(notesPrefs.lineNumbers)
    applyImageLayout()
    applyShortcuts(next.path)
    mounted = next.path
    pushed = next.content
    setStats(countText(pushed))
    setFormat(readFormat(editor.state))
    setOutlineTick((value) => value + 1)
    editor.focus()

    const scroll = cached?.scroll ?? 0
    requestAnimationFrame(() => {
      const current = view()
      if (current && scroll > 0) current.scrollDOM.scrollTop = scroll
    })
  }

  function applyNumbering(show: boolean): void {
    numberingOn = show
    view()?.dispatch({ effects: numbering.reconfigure(numberingOf(show)) })
  }

  function applyImageLayout(): void {
    view()?.dispatch({ effects: setImageLayout.of(notesPrefs.imageLayout(props.store.scope)) })
  }

  function applyShortcuts(path: string): void {
    shortcutState = JSON.stringify(notesPrefs.hotkeys)
    view()?.dispatch({ effects: shortcuts.reconfigure(keymapOf(path)) })
  }

  onMount(() => {
    if (!host) return
    const editor = new EditorView({ parent: host })
    setView(editor)
    switchTo(props.tab)
    setReady(true)
    const releaseFlush = registerFlush(flush)

    onCleanup(() => {
      releaseFlush()
      flush()
      if (outlineTimer) clearTimeout(outlineTimer)
      outlineTimer = null
      view()?.destroy()
      setView(null)
    })
  })

  createEffect(() => {
    const show = notesPrefs.lineNumbers
    if (!ready() || !view() || show === numberingOn) return
    applyNumbering(show)
  })

  createEffect(() => {
    const on = notesPrefs.imageLayout(props.store.scope)
    const editor = view()
    if (!ready() || !editor || editor.state.field(imageLayoutOn) === on) return
    editor.dispatch({ effects: setImageLayout.of(on) })
  })

  createEffect(() => {
    const sample = JSON.stringify(notesPrefs.hotkeys)
    if (!ready() || !view() || sample === shortcutState) return
    applyShortcuts(mounted ?? props.tab.path)
  })

  createEffect(() => {
    const tab = props.tab
    const path = tab.path
    const content = tab.content
    const editor = view()
    if (!ready() || !editor) return

    if (mounted !== path) {
      switchTo(tab)
      return
    }

    if (content === pushed) return
    pushed = content
    if (editor.state.doc.toString() !== content) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: content } })
    }
  })

  return (
    <div class="flex min-h-0 flex-1 flex-col">
      <NotesToolbar
        store={props.store}
        tab={props.tab}
        view={view()}
        format={format()}
        tocOpen={notesPrefs.outline}
        onToggleToc={() => notesPrefs.toggleOutline()}
      />

      <div class="note-scroll">
        <div
          class="note-editor"
          ref={(element) => (host = element)}
          style={{
            '--note-width': `${notesPrefs.width}px`,
            '--note-image-max': `${notesPrefs.imageMaxHeight}px`,
            '--note-font-size': `${notesPrefs.fontSize(props.store.scope)}px`
          }}
          data-blank-extra={notesPrefs.blankLineHeight}
        ></div>

        <Show when={notesPrefs.editorStats && view()}>
          <NotesStats stats={stats()} />
        </Show>

        <Show when={notesPrefs.outline && view()}>
          <NotesOutline
            view={view()}
            tick={outlineTick()}
            onClose={() => {
              notesPrefs.toggleOutline()
              view()?.focus()
            }}
          />
        </Show>
      </div>
    </div>
  )
}

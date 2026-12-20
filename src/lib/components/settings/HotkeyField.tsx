import { createSignal } from 'solid-js'
import { assignHotkey, chordFromEvent, chordLabel, chordOf } from '$lib/components/notes/hotkeys'
import { cn } from '$lib/utils/cn'

export default function HotkeyField(props: { id: string; label: string }) {
  const [listening, setListening] = createSignal(false)
  const chord = () => chordOf(props.id)

  function capture(event: KeyboardEvent): void {
    if (!listening()) return
    event.preventDefault()
    event.stopPropagation()

    if (event.key === 'Escape') {
      setListening(false)
      return
    }

    if (event.key === 'Backspace' || event.key === 'Delete') {
      assignHotkey(props.id, '')
      setListening(false)
      return
    }

    const next = chordFromEvent(event)
    if (!next) return
    assignHotkey(props.id, next)
    setListening(false)
  }

  return (
    <button
      type="button"
      class={cn(
        'h-7 w-[104px] shrink-0 rounded-md border bg-surface px-2 text-[11.5px] tabular-nums outline-none transition-colors',
        listening()
          ? 'border-primary/60 bg-primary/[0.06] text-primary'
          : 'border-line text-foreground hover:border-line-strong focus-visible:border-line-strong focus-visible:ring-2 focus-visible:ring-ring/25',
        !listening() && !chord() && 'text-muted-foreground/60'
      )}
      aria-label={`${props.label}快捷键`}
      onClick={() => setListening(true)}
      onBlur={() => setListening(false)}
      onKeyDown={capture}
    >
      {listening() ? '按下组合键…' : chordLabel(chord()) || '未设置'}
    </button>
  )
}

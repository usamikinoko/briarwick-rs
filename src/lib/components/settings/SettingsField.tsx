import { Show, type JSX } from 'solid-js'
import { cn } from '$lib/utils/cn'

export default function SettingsField(props: {
  value: string | number
  oninput?: (next: string) => void
  onchange?: (next: string) => void
  ariaLabel: string
  placeholder?: string
  type?: 'text' | 'password' | 'number'
  align?: 'left' | 'right'
  suffix?: string
  trailing?: JSX.Element
}) {
  const type = () => props.type ?? 'text'
  const align = () => props.align ?? 'left'
  const placeholder = () => props.placeholder ?? ''
  const suffix = () => props.suffix ?? ''

  return (
    <div
      class={cn(
        'flex h-7 w-full min-w-0 items-center overflow-hidden rounded-[4px] border border-line bg-surface pr-1',
        'transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/15'
      )}
    >
      <input
        class={cn(
          'h-full w-full min-w-0 bg-transparent px-2 font-mono text-[12px] leading-4 text-foreground outline-none',
          'text-ellipsis placeholder:font-sans placeholder:text-muted-foreground',
          align() === 'right' && 'text-right',
          type() === 'number' &&
            '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
        )}
        type={type()}
        value={props.value}
        placeholder={placeholder()}
        spellcheck={false}
        autocomplete="off"
        aria-label={props.ariaLabel}
        onInput={props.oninput ? (event) => props.oninput?.(event.currentTarget.value) : undefined}
        onChange={props.onchange ? (event) => props.onchange?.(event.currentTarget.value) : undefined}
      />

      <Show when={suffix()}>
        <span class="shrink-0 pr-1 text-[12px] leading-4 text-muted-foreground">{suffix()}</span>
      </Show>

      <Show when={props.trailing}>
        {(trailing) => <span class="flex shrink-0 items-center">{trailing()}</span>}
      </Show>
    </div>
  )
}

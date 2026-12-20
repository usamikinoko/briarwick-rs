import type { JSX } from 'solid-js'

export default function SettingsGroup(props: { title: string; children: JSX.Element }) {
  return (
    <section class="flex flex-col gap-2">
      <h2 class="px-1 text-[11px] font-semibold tracking-wide text-muted-foreground">{props.title}</h2>
      <div class="overflow-hidden rounded-lg border border-line bg-surface">{props.children}</div>
    </section>
  )
}

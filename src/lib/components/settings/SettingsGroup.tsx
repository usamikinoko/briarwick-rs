import type { JSX } from 'solid-js'

export default function SettingsGroup(props: { title: string; children: JSX.Element }) {
  return (
    <section class="flex flex-col gap-2.5">
      <h2 class="px-1.5 text-[15px] font-semibold leading-6 text-foreground">{props.title}</h2>
      <div class="overflow-hidden rounded-[4px] border border-line bg-surface shadow-soft">{props.children}</div>
    </section>
  )
}

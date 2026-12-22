import type { JSX } from 'solid-js'

export default function SettingsGroup(props: { title: string; children: JSX.Element }) {
  return (
    <section class="flex flex-col">
      <h2 class="mb-2 text-sm font-semibold leading-5 text-foreground">{props.title}</h2>
      <div class="overflow-hidden rounded-[4px] border border-line bg-card shadow-soft">{props.children}</div>
    </section>
  )
}

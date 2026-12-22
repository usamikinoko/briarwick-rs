import type { JSX } from 'solid-js'

export function PanelSection(props: { title: string; children: JSX.Element }) {
  return (
    <section class="flex flex-col gap-3 border-line px-4 py-4 [&:not(:last-child)]:border-b">
      <h2 class="text-sm font-semibold leading-5 text-foreground">{props.title}</h2>
      {props.children}
    </section>
  )
}

export default PanelSection

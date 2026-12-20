import type { JSX } from 'solid-js'

export function PanelSection(props: { title: string; children: JSX.Element }) {
  return (
    <section class="flex flex-col gap-2 border-line/60 px-3 py-2.5 [&:not(:last-child)]:border-b">
      <h2 class="text-[10.5px] font-medium tracking-wide text-muted-foreground/70">{props.title}</h2>
      {props.children}
    </section>
  )
}

export default PanelSection

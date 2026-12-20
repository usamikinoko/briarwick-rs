import type { JSX } from 'solid-js'

export function PanelSection(props: { title: string; children: JSX.Element }) {
  return (
    <section class="flex flex-col gap-2 border-line px-4 py-3 [&:not(:last-child)]:border-b">
      <h2 class="text-[13px] font-semibold leading-5 text-foreground">{props.title}</h2>
      {props.children}
    </section>
  )
}

export default PanelSection

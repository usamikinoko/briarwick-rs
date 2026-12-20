export default function SectionPlaceholder(props: { title: string }) {
  return (
    <div class="flex min-h-[220px] flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-center">
      <p class="text-[13px] font-medium text-foreground">{props.title}</p>
      <p class="text-[11.5px] text-muted-foreground">这个分区暂时没有可配置项</p>
    </div>
  )
}

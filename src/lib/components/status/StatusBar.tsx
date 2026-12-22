import { MemoryIndicator } from './MemoryIndicator'

export function StatusBar() {
  return (
    <footer class="statusbar relative z-chrome flex h-8 shrink-0 items-center justify-between gap-4 border-t border-line px-3 text-[13px] leading-4 text-muted-foreground">
      <div class="flex items-center gap-3" role="status" aria-live="polite" aria-label="任务状态" />
      <div class="flex items-center gap-3">
        <MemoryIndicator />
      </div>
    </footer>
  )
}

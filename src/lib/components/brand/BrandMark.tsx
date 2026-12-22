import { appConfig } from '$lib/stores/app-config.svelte'
import { AppLogo } from './AppLogo'

export function BrandMark() {
  return (
    <div class="flex items-center gap-2 pl-3 pr-1">
      <AppLogo class="size-[18px]" />
      <span class="text-[13px] font-semibold leading-none tracking-[0.01em] text-foreground/90">
        {appConfig.name}
      </span>
    </div>
  )
}

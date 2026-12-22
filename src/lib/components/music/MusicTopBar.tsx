import { Ellipsis, Music2 } from 'lucide-solid'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'
import { PageHeader } from '$lib/components/ui/page-header'
import { Tooltip } from '$lib/components/ui/tooltip'
import { buttonVariants } from '$lib/components/ui/button'
import { music } from '$lib/stores/music.svelte'

export default function MusicTopBar() {
  return (
    <PageHeader icon={Music2} title="音乐播放">
      <DropdownMenu.Root>
        <Tooltip label="更多" class="shrink-0">
          <DropdownMenu.Trigger
            as="button"
            type="button"
            class={buttonVariants({ variant: 'outline', size: 'icon' })}
            aria-label="更多"
          >
            <Ellipsis class="size-[18px]" strokeWidth={1.9} />
          </DropdownMenu.Trigger>
        </Tooltip>
        <DropdownMenu.Content align="end" class="w-48">
          <DropdownMenu.CheckboxItem
            checked={music.fade}
            closeOnSelect={false}
            onSelect={() => music.setFade(!music.fade)}
          >
            音乐淡入淡出
          </DropdownMenu.CheckboxItem>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </PageHeader>
  )
}

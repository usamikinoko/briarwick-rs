import { bridge } from '$lib/bridge'
import { appConfig } from '$lib/stores/app-config.svelte'
import { buttonVariants } from '$lib/components/ui/button'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'

export function MenuBar() {
  const closeWindow = (): void => bridge.window.close()
  const openAbout = (): void => {
    // reserved for about dialog
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class={buttonVariants({ variant: 'ghost', size: 'sm', class: 'h-6 px-2 text-[12px]' })}>
        应用
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item onSelect={openAbout}>关于 {appConfig.name}</DropdownMenu.Item>
        <DropdownMenu.Item variant="destructive" onSelect={closeWindow}>
          关闭 {appConfig.name}
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}

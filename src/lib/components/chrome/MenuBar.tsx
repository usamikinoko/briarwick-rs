import { Menu as MenuIcon } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { bridge } from '$lib/bridge'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'
import { route } from '$lib/stores/route.svelte'

interface MenuItem {
  readonly id: string
  readonly label: string
  readonly keycap?: string
  readonly run?: () => void
}

interface MenuSection {
  readonly id: string
  readonly label: string
  readonly items: readonly MenuItem[]
}

function runEdit(command: 'copy' | 'cut' | 'paste'): void {
  const active = document.activeElement
  if (!(active instanceof HTMLElement)) return
  const editable =
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active.isContentEditable
  if (!editable) return
  active.focus()
  if (command !== 'paste') {
    document.execCommand(command)
    return
  }
  void navigator.clipboard
    .readText()
    .then((text) => {
      if (!text) return
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
        const start = active.selectionStart ?? active.value.length
        const end = active.selectionEnd ?? start
        active.setRangeText(text, start, end, 'end')
        active.dispatchEvent(new Event('input', { bubbles: true }))
      } else {
        document.execCommand('insertText', false, text)
      }
    })
    .catch(() => undefined)
}

function MenuKeycap(props: { label: string }) {
  return (
    <span class="flex h-5 min-w-5 items-center justify-center rounded-[3px] bg-keycap px-1.5 text-[14px] font-medium leading-none text-keycap-foreground">
      {props.label}
    </span>
  )
}

export function MenuBar() {
  const sections: readonly MenuSection[] = [
    {
      id: 'file',
      label: '文件',
      items: [
        {
          id: 'close-window',
          label: '关闭窗口',
          run: () => bridge.window.close()
        }
      ]
    },
    {
      id: 'edit',
      label: '编辑',
      items: [
        { id: 'copy', label: '复制', keycap: 'Ctrl+C', run: () => runEdit('copy') },
        { id: 'paste', label: '粘贴', keycap: 'Ctrl+V', run: () => runEdit('paste') },
        { id: 'cut', label: '剪切', keycap: 'Ctrl+X', run: () => runEdit('cut') }
      ]
    },
    {
      id: 'help',
      label: '帮助',
      items: [
        { id: 'changelog', label: '更新日志', run: () => route.go('changelog') },
        {
          id: 'repository',
          label: '项目仓库',
          run: () => void bridge.system.openExternal('https://github.com/usamikinoko/briarwick-rs')
        },
        { id: 'data-dir', label: '打开数据目录', run: () => void bridge.system.openDataDir() }
      ]
    }
  ]

  function select(item: MenuItem): void {
    item.run?.()
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label="菜单"
        class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] p-0 text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/40 data-[expanded]:bg-accent data-[expanded]:text-accent-foreground"
      >
        <MenuIcon class="size-[18px]" strokeWidth={2} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start" class="w-44">
        <DropdownMenu.Group>
          <For each={sections}>
            {(section) => (
              <DropdownMenu.Sub gutter={6}>
                <DropdownMenu.SubTrigger>{section.label}</DropdownMenu.SubTrigger>
                <DropdownMenu.SubContent class="min-w-40">
                  <For each={section.items}>
                    {(item) => (
                      <DropdownMenu.Item
                        class="justify-between gap-4"
                        onSelect={() => select(item)}
                      >
                        <span class="flex-1">{item.label}</span>
                        <Show when={item.keycap}>
                          {(keycap) => (
                            <span class="flex shrink-0 items-center gap-1">
                              <For each={keycap().split('+')}>{(key) => <MenuKeycap label={key} />}</For>
                            </span>
                          )}
                        </Show>
                      </DropdownMenu.Item>
                    )}
                  </For>
                </DropdownMenu.SubContent>
              </DropdownMenu.Sub>
            )}
          </For>
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}

import { FolderOpen } from 'lucide-solid'
import { createSignal, onMount } from 'solid-js'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRow from '$lib/components/settings/SettingsRow'
import { Button } from '$lib/components/ui/button'
import { bridge } from '$lib/bridge'

export default function GeneralSection() {
  const [dir, setDir] = createSignal('')

  onMount(() => {
    void bridge.system
      .dataDir()
      .then((value) => setDir(value))
      .catch(() => {})
  })

  return (
    <SettingsGroup title="数据">
      <SettingsRow
        label="数据目录"
        hint="界面设置、看板统计与贴文都存在这里；升级或换机时拷走这个文件夹就能带上全部使用现场。它与图像、知识仓库的目录无关。"
        last
      >
        <span class="max-w-[260px] truncate text-[12px] leading-4 text-muted-foreground" title={dir()}>
          {dir()}
        </span>
        <Button
          variant="outline"
          size="icon"
          class="size-8 shrink-0"
          tooltip="打开数据目录"
          aria-label="打开数据目录"
          onClick={() => void bridge.system.openDataDir()}
        >
          <FolderOpen class="size-3.5" strokeWidth={1.9} />
        </Button>
      </SettingsRow>
    </SettingsGroup>
  )
}

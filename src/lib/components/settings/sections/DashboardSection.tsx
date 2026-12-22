import { RefreshCw } from 'lucide-solid'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRow from '$lib/components/settings/SettingsRow'
import SettingsSwitch from '$lib/components/settings/SettingsSwitch'
import { Button } from '$lib/components/ui/button'
import { dashboard, recollect } from '$lib/stores/dashboard.svelte'
import { dashboardPrefs } from '$lib/stores/dashboard-prefs.svelte'
import { formatStamp } from '$lib/utils/clock'
import { cn } from '$lib/utils/cn'

export default function DashboardSection() {
  const collected = () => dashboard.summary?.collectedAt ?? 0

  return (
    <SettingsGroup title="统计">
      <SettingsRow
        label="自动统计"
        hint="应用启动、退出与每晚 23:59 各统计一次；关掉之后既有的数据还能看，也能手动补统计。"
      >
        <SettingsSwitch
          checked={dashboardPrefs.auto}
          label="自动统计"
          onchange={(next) => (dashboardPrefs.auto = next)}
        />
      </SettingsRow>

      <SettingsRow label="立即统计" hint="重扫知识仓库与图像目录，统计完看板立刻刷新。" last>
        <span class="text-[14px] leading-4 tabular-nums text-muted-foreground">
          {collected() > 0 ? formatStamp(collected()) : '还没统计过'}
        </span>
        <Button
          variant="outline"
          size="icon"
          class="shrink-0"
          tooltip={dashboard.collecting ? '正在统计…' : '立即统计'}
          aria-label={dashboard.collecting ? '正在统计' : '立即统计'}
          disabled={dashboard.collecting}
          onClick={() => void recollect()}
        >
          <RefreshCw
            class={cn('size-[18px]', dashboard.collecting && 'animate-spin')}
            strokeWidth={1.9}
          />
        </Button>
      </SettingsRow>
    </SettingsGroup>
  )
}

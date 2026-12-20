import { createMemo, For, onMount, Show } from 'solid-js'
import {
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Ellipsis,
  Files,
  Flame,
  Inbox,
  LayoutDashboard,
  PenLine,
  RefreshCw
} from 'lucide-solid'
import DivergingBars from '$lib/components/dashboard/DivergingBars'
import HeatmapGrid from '$lib/components/dashboard/HeatmapGrid'
import SummaryCard from '$lib/components/dashboard/SummaryCard'
import { formatCount, formatSigned, longestStreak } from '$lib/components/dashboard/heat'
import { Button, buttonVariants } from '$lib/components/ui/button'
import { DropdownMenu } from '$lib/components/ui/dropdown-menu'
import { Tooltip } from '$lib/components/ui/tooltip'
import { dashboard, loadDashboard, recollect } from '$lib/stores/dashboard.svelte'
import { dashboardPrefs } from '$lib/stores/dashboard-prefs.svelte'
import { formatStamp } from '$lib/utils/clock'
import { cn } from '$lib/utils/cn'

const VIEWS = [
  {
    label: '数据卡片',
    get: () => dashboardPrefs.cards,
    set: (on: boolean) => {
      dashboardPrefs.cards = on
    }
  },
  {
    label: '本周数据',
    get: () => dashboardPrefs.recent,
    set: (on: boolean) => {
      dashboardPrefs.recent = on
    }
  },
  {
    label: '热力图',
    get: () => dashboardPrefs.heat,
    set: (on: boolean) => {
      dashboardPrefs.heat = on
    }
  }
]

export default function DashboardPage() {
  onMount(() => void loadDashboard())

  const notes = createMemo(() => dashboard.summary?.notes ?? null)
  const journal = createMemo(() => dashboard.summary?.journal ?? null)
  const images = createMemo(() => dashboard.summary?.images ?? null)
  const collectedAt = createMemo(() => dashboard.summary?.collectedAt ?? 0)
  const yesterday = createMemo(() => {
    const current = notes()
    return current ? (current.heat[current.heat.length - 2]?.net ?? 0) : 0
  })
  const best = createMemo(() => {
    const current = notes()
    return current ? longestStreak(current.heat) : 0
  })
  const daily = createMemo(() => {
    const current = notes()
    return current ? Math.round(current.monthWords / 30) : 0
  })
  const ready = createMemo(() => {
    const currentNotes = notes()
    const currentJournal = journal()
    const currentImages = images()
    return currentNotes && currentJournal && currentImages
      ? { notes: currentNotes, journal: currentJournal, images: currentImages }
      : null
  })

  const tone = (value: number): 'add' | 'down' | 'plain' =>
    value > 0 ? 'add' : value < 0 ? 'down' : 'plain'

  const cards = () => dashboardPrefs.cards
  const recent = () => dashboardPrefs.recent
  const heat = () => dashboardPrefs.heat
  const empty = () => dashboardPrefs.none

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="全量看板">
      <header class="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div class="flex min-w-0 items-center gap-2">
          <LayoutDashboard class="size-[15px] shrink-0 text-muted-foreground" strokeWidth={1.9} />
          <h1 class="shrink-0 text-[13px] font-semibold text-foreground">全量看板</h1>
          <Show when={collectedAt() > 0}>
            <span class="truncate text-[11px] text-muted-foreground">
              上次统计 {formatStamp(collectedAt())}
            </span>
          </Show>
        </div>

        <div class="flex shrink-0 items-center gap-1.5">
          <Button
            variant="outline"
            size="icon"
            class="size-8 shrink-0"
            tooltip={dashboard.collecting ? '正在统计…' : '立即统计'}
            aria-label={dashboard.collecting ? '正在统计' : '立即统计'}
            disabled={dashboard.collecting}
            onClick={() => void recollect()}
          >
            <RefreshCw
              class={`size-[14px] ${dashboard.collecting ? 'animate-spin' : ''}`}
              strokeWidth={1.9}
            />
          </Button>

          <DropdownMenu.Root>
            <Tooltip label={{ label: '选择展示内容', placement: 'bottom' }}>
              <DropdownMenu.Trigger
                as="button"
                type="button"
                class={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'size-8 shrink-0')}
                aria-label="选择展示内容"
              >
                <Ellipsis class="size-[15px]" strokeWidth={1.9} />
              </DropdownMenu.Trigger>
            </Tooltip>
            <DropdownMenu.Content align="end" class="w-[136px]">
              <For each={VIEWS}>
                {(view) => (
                  <DropdownMenu.CheckboxItem
                    checked={view.get()}
                    closeOnSelect={false}
                    onCheckedChange={(on) => view.set(on)}
                  >
                    {view.label}
                  </DropdownMenu.CheckboxItem>
                )}
              </For>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </div>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <div
          class={cn(
            'mx-auto flex w-full max-w-[1040px] flex-col gap-6 px-6 py-5',
            empty() && 'h-full justify-center items-center'
          )}
        >
          <Show
            when={dashboard.phase === 'error'}
            fallback={
              <Show
                when={ready()}
                keyed
                fallback={<p class="py-10 text-center text-[12px] text-muted-foreground">正在读取看板…</p>}
              >
                {(info) => (
                  <Show
                    when={empty()}
                    fallback={
                      <>
                        <section class="flex flex-col gap-3" aria-label="知识仓库统计">
                          <h2 class="dash-section-title">知识仓库</h2>

                          <Show when={cards()}>
                            <div class="dash-cards">
                              <SummaryCard
                                icon={PenLine}
                                label="今日写作字数"
                                value={formatSigned(info.notes.today)}
                                unit="字"
                                hint={`昨日 ${formatSigned(yesterday())}`}
                                tone={tone(info.notes.today)}
                              />
                              <SummaryCard
                                icon={Flame}
                                label="连续写作天数"
                                value={String(info.notes.streak)}
                                unit="天"
                                hint={`窗口内最长 ${best()} 天`}
                                tone="plain"
                              />
                              <SummaryCard
                                icon={CalendarRange}
                                label="近一个月写作字数"
                                value={formatSigned(info.notes.monthWords)}
                                unit="字"
                                hint={`日均 ${formatSigned(daily())}`}
                                tone={tone(info.notes.monthWords)}
                              />
                              <SummaryCard
                                icon={Files}
                                label="近一个月改动文件"
                                value={formatCount(info.notes.monthFiles)}
                                unit="个"
                                hint="近 30 天"
                                tone="plain"
                              />
                            </div>
                          </Show>

                          <Show when={heat()}>
                            <HeatmapGrid days={info.notes.heat} title="写作热力图" unit="字" />
                          </Show>

                          <Show when={recent()}>
                            <div class="dash-panel">
                              <div class="dash-panel__head">
                                <p class="dash-panel__title">本周写作字数统计</p>
                              </div>
                              <DivergingBars days={info.notes.recent} />
                            </div>
                          </Show>
                        </section>

                        <Show when={cards() || heat()}>
                          <section class="flex flex-col gap-3" aria-label="流年碎记统计">
                            <h2 class="dash-section-title">流年碎记</h2>

                            <Show when={cards()}>
                              <div class="dash-cards">
                                <SummaryCard
                                  icon={Flame}
                                  label="连续记录天数"
                                  value={String(info.journal.streak)}
                                  unit="天"
                                  hint="含今天向前数"
                                  tone="plain"
                                />
                                <SummaryCard
                                  icon={CalendarDays}
                                  label="近一个月记录字数"
                                  value={formatSigned(info.journal.monthWords)}
                                  unit="字"
                                  hint="近 30 天"
                                  tone={tone(info.journal.monthWords)}
                                />
                                <SummaryCard
                                  icon={CalendarRange}
                                  label="近一年记录字数"
                                  value={formatSigned(info.journal.yearWords)}
                                  unit="字"
                                  hint="近 365 天"
                                  tone={tone(info.journal.yearWords)}
                                />
                                <SummaryCard
                                  icon={CalendarCheck}
                                  label="近一年记录天数"
                                  value={formatCount(info.journal.yearDays)}
                                  unit="天"
                                  hint="近 365 天"
                                  tone="plain"
                                />
                              </div>
                            </Show>

                            <Show when={heat()}>
                              <HeatmapGrid days={info.journal.heat} title="日记热力图" unit="字" />
                            </Show>
                          </section>
                        </Show>

                        <Show when={heat()}>
                          <section class="flex flex-col gap-3" aria-label="图像管理统计">
                            <h2 class="dash-section-title">图像管理</h2>
                            <HeatmapGrid days={info.images.heat} title="图像热力图" unit="张" />
                          </section>
                        </Show>
                      </>
                    }
                  >
                    <div class="flex flex-col items-center gap-3 text-center">
                      <Inbox class="size-8 text-muted-foreground/40" strokeWidth={1.4} />
                      <p class="text-[12.5px] text-muted-foreground">无可展示数据</p>
                    </div>
                  </Show>
                )}
              </Show>
            }
          >
            <p class="py-10 text-center text-[12px] text-muted-foreground">
              看板数据读取失败，稍后再试或点右上角重新统计。
            </p>
          </Show>
        </div>
      </div>
    </section>
  )
}

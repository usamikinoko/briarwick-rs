import { createMemo, onMount, Show } from 'solid-js'
import ChangelogTimeline from '$lib/components/changelog/ChangelogTimeline'
import { Button } from '$lib/components/ui/button'
import { Tooltip } from '$lib/components/ui/tooltip'
import { changelog, loadChangelog, loadMore } from '$lib/stores/changelog.svelte'

export default function ChangelogPage() {
  onMount(() => void loadChangelog())

  const isEmpty = createMemo(() => changelog.status === 'ready' && changelog.days.length === 0)

  return (
    <section class="relative flex min-h-0 flex-1 flex-col" aria-label="开发日志">
      <header class="absolute inset-x-0 top-0 z-10 flex h-11 items-center gap-2.5 border-b border-line bg-background px-6">
        <h1 class="text-[14px] font-semibold leading-none text-foreground">开发日志</h1>
        <Show when={changelog.status === 'ready'}>
          <Tooltip label="读取自根目录 update.yaml">
            <span class="text-[11.5px] text-muted-foreground">{changelog.total} 条</span>
          </Tooltip>
        </Show>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto pt-11">
        <div class="mx-auto w-full max-w-[880px] px-8 py-5">
          <Show
            when={changelog.status === 'loading' && changelog.days.length === 0}
            fallback={
              <Show
                when={changelog.status === 'error'}
                fallback={
                  <Show
                    when={isEmpty()}
                    fallback={
                      <>
                        <ChangelogTimeline days={changelog.days} />
                        <Show when={changelog.hasMore}>
                          <div class="mt-7 flex justify-center">
                            <Button variant="outline" size="md" onClick={loadMore}>
                              加载更多
                            </Button>
                          </div>
                        </Show>
                      </>
                    }
                  >
                    <p class="text-[12px] text-muted-foreground">还没有开发日志，先往 update.yaml 里补几条吧。</p>
                  </Show>
                }
              >
                <p class="text-[12px] text-destructive">读取 update.yaml 失败，请检查文件是否存在且格式正确。</p>
              </Show>
            }
          >
            <p class="text-[12px] text-muted-foreground">正在读取开发日志…</p>
          </Show>
        </div>
      </div>
    </section>
  )
}

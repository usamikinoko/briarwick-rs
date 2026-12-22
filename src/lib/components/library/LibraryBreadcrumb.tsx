import { ChevronRight } from 'lucide-solid'
import { createMemo, For, Show } from 'solid-js'
import { library, navigate } from '$lib/stores/library.svelte'
import { cn } from '$lib/utils/cn'

export default function LibraryBreadcrumb() {
  const crumbs = createMemo(() => library.crumbs)

  return (
    <nav class="flex min-w-0 items-center gap-1.5" aria-label="当前目录">
      <For each={crumbs()}>
        {(crumb, index) => {
          const last = () => index() === crumbs().length - 1
          return (
            <>
              <Show when={index() > 0}>
                <ChevronRight class="size-[18px] shrink-0 text-muted-foreground/45" strokeWidth={2} />
              </Show>
              <button
                class={cn(
                  'flex h-8 max-w-[200px] items-center truncate rounded-[4px] px-2.5 text-[14px] leading-5 transition-colors',
                  last()
                    ? 'font-medium text-foreground'
                    : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                )}
                aria-current={last() ? 'page' : undefined}
                onClick={() => void navigate(crumb.path)}
              >
                {crumb.name}
              </button>
            </>
          )
        }}
      </For>
    </nav>
  )
}

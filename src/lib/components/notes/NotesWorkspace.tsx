import { createEffect, createMemo, Show, type Component } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import type { LucideProps } from 'lucide-solid'
import NotesEditor from '$lib/components/notes/NotesEditor'
import NotesTabs from '$lib/components/notes/NotesTabs'
import NotesTree from '$lib/components/notes/NotesTree'
import { Button } from '$lib/components/ui/button'
import type { NotesStore } from '$lib/stores/notes.svelte'
import { route } from '$lib/stores/route.svelte'

export default function NotesWorkspace(props: {
  store: NotesStore
  root: string
  icon: Component<LucideProps>
  title: string
  hint: string
}) {
  let requested: string | null = null
  createEffect(() => {
    const root = props.root
    if (root === requested) return
    requested = root
    void props.store.reload()
  })

  const active = createMemo(() => props.store.activeTab)

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label={props.title}>
      <div class="flex min-h-0 flex-1">
        <NotesTree store={props.store} />

        <div class="flex min-h-0 min-w-0 flex-1 flex-col">
          <NotesTabs store={props.store} />

          <Show
            when={props.store.phase !== 'error'}
            fallback={
              <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-center">
                <Dynamic
                  component={props.icon}
                  class="size-8 text-muted-foreground/40"
                  strokeWidth={1.4}
                />
                <p class="text-[12.5px] text-muted-foreground">
                  {props.store.reason === 'no-root'
                    ? `还没有设置${props.store.label}目录`
                    : '目录不存在或无法访问'}
                </p>
                <Show when={props.store.reason === 'no-root'}>
                  <Button variant="outline" size="md" onClick={() => route.go('settings')}>
                    前往设置
                  </Button>
                </Show>
              </div>
            }
          >
            <Show
              when={active()}
              fallback={
                <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
                  <Dynamic
                    component={props.icon}
                    class="size-9 text-muted-foreground/30"
                    strokeWidth={1.3}
                  />
                  <div>
                    <p class="text-[13px] font-medium text-foreground">{props.title}</p>
                    <p class="mx-auto mt-1 max-w-[320px] text-[11.5px] leading-relaxed text-muted-foreground">
                      {props.hint}
                    </p>
                  </div>
                </div>
              }
            >
              {(tab) => (
                <NotesEditor
                  store={props.store}
                  tab={tab()}
                  onChange={props.store.setContent}
                  onSave={props.store.save}
                />
              )}
            </Show>
          </Show>
        </div>
      </div>
    </section>
  )
}

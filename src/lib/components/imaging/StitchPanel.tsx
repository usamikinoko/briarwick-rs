import { ClipboardPaste, Upload } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { Switch } from '$lib/components/ui/switch'
import { Tooltip } from '$lib/components/ui/tooltip'
import { cn } from '$lib/utils/cn'
import { COMPRESS_LIMITS } from './crop-params'
import HistoryList from './HistoryList'
import OptionButton from './OptionButton'
import PanelSection from './PanelSection'
import { STITCH_LAYOUTS } from './stitch-layout'
import type { StitchSession } from './stitch-session.svelte'
import StitchThumbs from './StitchThumbs'

export default function StitchPanel(props: { session: StitchSession }) {
  let picker: HTMLInputElement | undefined
  const params = () => props.session.params

  function onPick(event: Event): void {
    const input = event.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (file) void props.session.pick(file)
  }

  return (
    <>
      <input
        class="hidden"
        type="file"
        accept="image/*"
        aria-label="选择图像文件"
        ref={picker}
        onChange={onPick}
      />

      <PanelSection title="图像">
        <div class="flex gap-2.5">
          <Button
            variant="outline"
            size="sm"
            class="flex-1"
            disabled={props.session.busy || props.session.full}
            onClick={() => picker?.click()}
          >
            <Upload class="size-[18px]" strokeWidth={1.9} />
            上传
          </Button>
          <Button
            variant="outline"
            size="sm"
            class="flex-1"
            disabled={props.session.busy || props.session.full}
            onClick={() => void props.session.paste()}
          >
            <ClipboardPaste class="size-[18px]" strokeWidth={1.9} />
            粘贴
          </Button>
        </div>

        <Show when={props.session.images.length > 0}>
          <div class="mt-3">
            <StitchThumbs images={props.session.images} onRemove={(id) => props.session.remove(id)} />
          </div>
        </Show>
      </PanelSection>

      <PanelSection title="拼接布局">
        <div class="flex gap-2.5">
          <For each={STITCH_LAYOUTS}>
            {(layout) => (
              <Tooltip label={layout.name} class="flex-1 min-w-0">
                <button
                  type="button"
                  class={cn(
                    'grid h-8 min-w-0 flex-1 place-items-center rounded-[4px] border outline-none transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98]',
                    'focus-visible:ring-2 focus-visible:ring-ring/25',
                    props.session.layout === layout.id
                      ? 'border-ring bg-accent text-foreground'
                      : 'border-line bg-surface text-muted-foreground hover:border-input hover:bg-accent/60 hover:text-foreground'
                  )}
                  aria-label={layout.name}
                  aria-pressed={props.session.layout === layout.id}
                  onClick={() => props.session.setLayout(layout.id)}
                >
                  <svg viewBox="0 0 20 20" class="size-[18px]" aria-hidden="true">
                    <For each={layout.glyph}>
                      {(cell) => (
                        <rect x={cell[0]} y={cell[1]} width={cell[2]} height={cell[3]} rx="1.6" fill="currentColor" />
                      )}
                    </For>
                  </svg>
                </button>
              </Tooltip>
            )}
          </For>
        </div>
      </PanelSection>

      <PanelSection title="输出">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[14px] leading-5 text-muted-foreground">压缩图像</span>
          <Switch
            checked={params().compress}
            label="压缩图像"
            onchange={(on) => props.session.setCompress(on)}
          />
        </div>

        <Show when={params().compress}>
          <div class="mt-3 flex gap-2.5">
            <For each={COMPRESS_LIMITS}>
              {(limit) => (
                <OptionButton
                  label={limit.name}
                  active={params().limit === limit.bytes}
                  onClick={() => props.session.setLimit(limit.bytes)}
                />
              )}
            </For>
          </div>
        </Show>
      </PanelSection>

      <PanelSection title="历史图像">
        <HistoryList
          items={props.session.history}
          onOpen={(id) => void props.session.reopen(id)}
          onRemove={(id) => void props.session.forget(id)}
        />
      </PanelSection>
    </>
  )
}

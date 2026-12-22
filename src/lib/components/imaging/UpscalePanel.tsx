import { ClipboardPaste, Upload } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { Switch } from '$lib/components/ui/switch'
import { cn } from '$lib/utils/cn'
import { COMPRESS_LIMITS } from './crop-params'
import HistoryList from './HistoryList'
import OptionButton from './OptionButton'
import PanelSection from './PanelSection'
import type { UpscaleSession } from './upscale-session.svelte'
import { UPSCALE_FACTORS, planUpscale } from './upscale'

export default function UpscalePanel(props: { session: UpscaleSession }) {
  let picker: HTMLInputElement | undefined
  const params = () => props.session.params
  const image = () => props.session.image
  const plan = () => props.session.plan

  const outcome = () => {
    const current = image()
    if (!current) return ''
    const size = planUpscale(current.width, current.height, props.session.factor)
    if (size.ok) return `输出 ${size.width}×${size.height}`
    return size.reason === 'edge' ? '超出单边上限' : '超出总像素上限'
  }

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
            disabled={props.session.busy}
            onClick={() => picker?.click()}
          >
            <Upload class="size-[18px]" strokeWidth={1.9} />
            上传
          </Button>
          <Button
            variant="outline"
            size="sm"
            class="flex-1"
            disabled={props.session.busy}
            onClick={() => void props.session.paste()}
          >
            <ClipboardPaste class="size-[18px]" strokeWidth={1.9} />
            粘贴
          </Button>
        </div>
      </PanelSection>

      <PanelSection title="放大倍数">
        <div class="flex gap-2.5">
          <For each={UPSCALE_FACTORS}>
            {(factor) => (
              <OptionButton
                label={`${factor} 倍`}
                active={props.session.factor === factor}
                onClick={() => props.session.setFactor(factor)}
              />
            )}
          </For>
        </div>

        <Show when={outcome()}>
          <p class={cn('text-[14px] tabular-nums text-muted-foreground/80', !plan()?.ok && 'text-destructive')}>
            {outcome()}
          </p>
        </Show>
      </PanelSection>

      <PanelSection title="输出">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[14px] leading-5 text-muted-foreground">压缩体积</span>
          <Switch
            checked={params().compress}
            label="压缩体积"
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

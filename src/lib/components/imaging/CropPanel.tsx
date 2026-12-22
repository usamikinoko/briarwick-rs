import { Circle, ClipboardPaste, Square, Upload } from 'lucide-solid'
import { For, Show } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { Switch } from '$lib/components/ui/switch'
import { COMPRESS_LIMITS, CUSTOM_RATIO, RATIO_OPTIONS } from './crop-params'
import type { CropSession } from './crop-session.svelte'
import HistoryList from './HistoryList'
import OptionButton from './OptionButton'
import PanelField from './PanelField'
import PanelSection from './PanelSection'
import PanelSelect from './PanelSelect'

export default function CropPanel(props: { session: CropSession }) {
  let picker: HTMLInputElement | undefined
  const params = () => props.session.params
  const circle = () => params().shape === 'circle'
  const custom = () => params().ratio === CUSTOM_RATIO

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

      <PanelSection title="裁剪形状">
        <div class="flex gap-2.5">
          <OptionButton
            label="矩形"
            icon={Square}
            active={!circle()}
            onClick={() => props.session.setShape('rect')}
          />
          <OptionButton
            label="正圆"
            icon={Circle}
            active={circle()}
            onClick={() => props.session.setShape('circle')}
          />
        </div>
      </PanelSection>

      <PanelSection title="裁剪参数">
        <Show
          when={circle()}
          fallback={
            <>
              <PanelSelect
                value={params().ratio}
                options={RATIO_OPTIONS}
                ariaLabel="裁剪比例"
                onchange={(id) => props.session.setRatio(id)}
              />

              <Show when={custom()}>
                <div class="mt-3 flex gap-2.5">
                  <OptionButton
                    label="比例"
                    active={params().custom === 'ratio'}
                    onClick={() => props.session.setCustom('ratio')}
                  />
                  <OptionButton
                    label="像素"
                    active={params().custom === 'pixel'}
                    onClick={() => props.session.setCustom('pixel')}
                  />
                </div>

                <Show
                  when={params().custom === 'ratio'}
                  fallback={
                    <div class="mt-3 flex flex-col gap-2.5">
                      <PanelField
                        label="宽"
                        suffix="px"
                        value={params().pixelW}
                        onchange={(value) => props.session.setPixel('pixelW', value)}
                      />
                      <PanelField
                        label="高"
                        suffix="px"
                        value={params().pixelH}
                        onchange={(value) => props.session.setPixel('pixelH', value)}
                      />
                    </div>
                  }
                >
                  <div class="mt-3 flex items-center gap-2.5">
                    <PanelField
                      label="宽"
                      value={params().ratioW}
                      onchange={(value) => props.session.setRatioValue('ratioW', value)}
                    />
                    <span class="shrink-0 text-[13px] text-muted-foreground">:</span>
                    <PanelField
                      label="高"
                      value={params().ratioH}
                      onchange={(value) => props.session.setRatioValue('ratioH', value)}
                    />
                  </div>
                </Show>
              </Show>
            </>
          }
        >
          <PanelField
            label="半径"
            suffix="px"
            value={params().radius}
            onchange={(value) => props.session.setRadius(value)}
          />
        </Show>
      </PanelSection>

      <PanelSection title="输出">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[13px] leading-5 text-muted-foreground">压缩图像</span>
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

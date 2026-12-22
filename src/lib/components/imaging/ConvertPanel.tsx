import { ClipboardPaste, Upload } from 'lucide-solid'
import { For } from 'solid-js'
import { Button } from '$lib/components/ui/button'
import { CONVERT_FORMATS, VOLUME_PRESETS, targetOf, type ConvertParams } from './convert-format'
import type { ConvertSession } from './convert-session.svelte'
import HistoryList from './HistoryList'
import OptionButton from './OptionButton'
import PanelSection from './PanelSection'
import PanelSelect from './PanelSelect'

export default function ConvertPanel(props: { session: ConvertSession }) {
  let picker: HTMLInputElement | undefined
  const params = () => props.session.params

  function onPick(event: Event): void {
    const input = event.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (file) void props.session.pick(file)
  }

  function targetName(id: string): string {
    const image = props.session.image
    if (id === 'keep' && image) return `保持原格式（${targetOf('keep', image.mime, image.name).toUpperCase()}）`
    return CONVERT_FORMATS.find((format) => format.id === id)?.name ?? id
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

      <PanelSection title="目标格式">
        <PanelSelect
          value={params().format}
          options={CONVERT_FORMATS.map((format) => ({ id: format.id, name: targetName(format.id) }))}
          ariaLabel="目标格式"
          onchange={(next) => props.session.setFormat(next as ConvertParams['format'])}
        />
      </PanelSection>

      <PanelSection title="输出体积">
        <div class="grid grid-cols-2 gap-2.5">
          <For each={VOLUME_PRESETS}>
            {(preset) => (
              <OptionButton
                label={preset.name}
                active={params().volume === preset.id}
                class="flex-none"
                onClick={() => props.session.setVolume(preset.id)}
              />
            )}
          </For>
        </div>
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

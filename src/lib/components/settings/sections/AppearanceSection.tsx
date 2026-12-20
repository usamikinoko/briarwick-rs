import { createSignal, Show } from 'solid-js'
import ColorPicker from '$lib/components/settings/ColorPicker'
import PrimaryColorSelect from '$lib/components/settings/PrimaryColorSelect'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRow from '$lib/components/settings/SettingsRow'
import ThemeChoice from '$lib/components/settings/ThemeChoice'
import { theme } from '$lib/stores/theme.svelte'

export default function AppearanceSection() {
  const [picking, setPicking] = createSignal(false)

  return (
    <>
      <SettingsGroup title="主题">
        <SettingsRow
          label="界面配色"
          hint="亮色为默认。切到暗色时，正文、代码块与窗口外框一起换，不必逐处调。"
        >
          <ThemeChoice />
        </SettingsRow>

        <SettingsRow
          label="主题色"
          hint="按钮、高亮与选中态用的强调色。可选标准七色，或自定义取一个任意颜色。"
          last
        >
          <PrimaryColorSelect
            value={theme.primary}
            onchange={(next) => (theme.primary = next)}
            oncustom={() => setPicking(true)}
          />
        </SettingsRow>
      </SettingsGroup>

      <Show when={picking()}>
        <ColorPicker
          initial={theme.primary}
          onconfirm={(hsl) => {
            theme.primary = hsl
            setPicking(false)
          }}
          oncancel={() => setPicking(false)}
        />
      </Show>
    </>
  )
}

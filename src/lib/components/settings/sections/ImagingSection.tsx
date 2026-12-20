import PickFolderButton from '$lib/components/settings/PickFolderButton'
import SettingsField from '$lib/components/settings/SettingsField'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRow from '$lib/components/settings/SettingsRow'
import { pickDownloadDir, setDownloadDir, settingsDraft } from '$lib/stores/settings-draft.svelte'

export default function ImagingSection() {
  return (
    <SettingsGroup title="成品下载">
      <SettingsRow
        label="下载目录"
        hint="裁剪、拼接、转换与提升的成品都静默存到这里；留空则跟随系统下载目录。"
        last
      >
        <SettingsField
          value={settingsDraft.downloadDir}
          oninput={setDownloadDir}
          ariaLabel="成品下载目录"
          placeholder="留空则使用系统下载目录"
          trailing={<PickFolderButton onclick={() => void pickDownloadDir()} />}
        />
      </SettingsRow>
    </SettingsGroup>
  )
}

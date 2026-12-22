import PickFolderButton from '$lib/components/settings/PickFolderButton'
import SettingsField from '$lib/components/settings/SettingsField'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRow from '$lib/components/settings/SettingsRow'
import SyncSettings from '$lib/components/settings/SyncSettings'
import { pickMusicRoot, setMusicRoot, settingsDraft } from '$lib/stores/settings-draft.svelte'

export default function MusicSection() {
  return (
    <>
      <SettingsGroup title="存储位置">
        <SettingsRow label="音乐目录" last>
          <SettingsField
            value={settingsDraft.musicRoot}
            oninput={setMusicRoot}
            ariaLabel="音乐目录"
            placeholder="选择或输入目录路径"
            trailing={<PickFolderButton onclick={() => void pickMusicRoot()} />}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="COS 云同步">
        <SyncSettings target="music" sync={settingsDraft.musicSync} title="" />
      </SettingsGroup>
    </>
  )
}

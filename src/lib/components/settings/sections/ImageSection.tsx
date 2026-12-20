import PickFolderButton from '$lib/components/settings/PickFolderButton'
import SettingsField from '$lib/components/settings/SettingsField'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRow from '$lib/components/settings/SettingsRow'
import SyncSettings from '$lib/components/settings/SyncSettings'
import {
  pickImageRoot,
  setImageRoot,
  setMaxUploadMb,
  settingsDraft
} from '$lib/stores/settings-draft.svelte'

export default function ImageSection() {
  const maxUploadMb = () =>
    String(Math.round((settingsDraft.maxUploadBytes / (1024 * 1024)) * 10) / 10)

  return (
    <>
      <SettingsGroup title="存储位置">
        <SettingsRow
          label="图像资源目录"
          hint="图像管理页从这里开始展示目录树；留空则图库不加载任何内容。"
        >
          <SettingsField
            value={settingsDraft.imageRoot}
            oninput={setImageRoot}
            ariaLabel="图像资源目录"
            placeholder="选择或输入目录路径"
            trailing={<PickFolderButton onclick={() => void pickImageRoot()} />}
          />
        </SettingsRow>

        <SettingsRow
          label="上传体积上限"
          hint="上传或粘贴的图像超过该体积时会先询问：压缩后入库、原样入库或放弃。"
          last
        >
          <SettingsField
            type="number"
            value={maxUploadMb()}
            align="right"
            suffix="MB"
            onchange={setMaxUploadMb}
            ariaLabel="上传体积上限（MB）"
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="COS 云同步">
        <SyncSettings target="image" sync={settingsDraft.imageSync} title="" />
      </SettingsGroup>
    </>
  )
}

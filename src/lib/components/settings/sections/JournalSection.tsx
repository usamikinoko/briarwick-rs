import AttachmentCleanup from '$lib/components/settings/AttachmentCleanup'
import EditorPrefsGroup from '$lib/components/settings/EditorPrefsGroup'
import PickFolderButton from '$lib/components/settings/PickFolderButton'
import SettingsField from '$lib/components/settings/SettingsField'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRow from '$lib/components/settings/SettingsRow'
import SyncSettings from '$lib/components/settings/SyncSettings'
import { pickJournalRoot, setJournalRoot, settingsDraft } from '$lib/stores/settings-draft.svelte'

export default function JournalSection() {
  return (
    <>
      <SettingsGroup title="存储位置">
        <SettingsRow
          label="流年碎记目录"
          hint="流年碎记页从这里开始展示 markdown 文件树；留空则该页不扫描任何路径。"
          last
        >
          <SettingsField
            value={settingsDraft.journalRoot}
            oninput={setJournalRoot}
            ariaLabel="流年碎记目录"
            placeholder="选择或输入目录路径"
            trailing={<PickFolderButton onclick={() => void pickJournalRoot()} />}
          />
        </SettingsRow>
      </SettingsGroup>

      <EditorPrefsGroup scope="journal" />

      <SettingsGroup title="图像附件">
        <SettingsRow
          label="清理未引用的图像"
          hint="正文里粘贴的图存在根目录的 .attachments/images 下；笔记删掉后图会留下，这里按正文里的引用对一遍，没被引用的移入回收站。"
          last
        >
          <AttachmentCleanup scope="journal" />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="COS 云同步">
        <SyncSettings target="journal" sync={settingsDraft.journalSync} title="" />
      </SettingsGroup>
    </>
  )
}

import AttachmentCleanup from '$lib/components/settings/AttachmentCleanup'
import EditorPrefsGroup from '$lib/components/settings/EditorPrefsGroup'
import PickFolderButton from '$lib/components/settings/PickFolderButton'
import SettingsField from '$lib/components/settings/SettingsField'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRow from '$lib/components/settings/SettingsRow'
import SyncSettings from '$lib/components/settings/SyncSettings'
import { pickNotesRoot, setNotesRoot, settingsDraft } from '$lib/stores/settings-draft.svelte'

export default function NotesSection() {
  return (
    <>
      <SettingsGroup title="存储位置">
        <SettingsRow
          label="知识仓库目录"
          hint="知识仓库页从这里开始展示 markdown 文件树；留空则该页不扫描任何路径。"
          last
        >
          <SettingsField
            value={settingsDraft.notesRoot}
            oninput={setNotesRoot}
            ariaLabel="知识仓库目录"
            placeholder="选择或输入目录路径"
            trailing={<PickFolderButton onclick={() => void pickNotesRoot()} />}
          />
        </SettingsRow>
      </SettingsGroup>

      <EditorPrefsGroup scope="notes" />

      <SettingsGroup title="图像附件">
        <SettingsRow
          label="清理未引用的图像"
          hint="正文里粘贴的图存在根目录的 .attachments/images 下；笔记删掉后图会留下，这里按正文里的引用对一遍，没被引用的移入回收站。"
          last
        >
          <AttachmentCleanup scope="notes" />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="COS 云同步">
        <SyncSettings target="notes" sync={settingsDraft.notesSync} title="" />
      </SettingsGroup>
    </>
  )
}

import { Feather } from 'lucide-solid'
import NotesWorkspace from '$lib/components/notes/NotesWorkspace'
import { appConfig } from '$lib/stores/app-config.svelte'
import { journal } from '$lib/stores/notes.svelte'

export default function JournalPage() {
  return (
    <NotesWorkspace
      store={journal}
      root={appConfig.journalRoot}
      icon={Feather}
      title="流年碎记"
      hint="日记与知识仓库分开存放：同样是一棵 markdown 文件树，点开即可编辑。"
    />
  )
}

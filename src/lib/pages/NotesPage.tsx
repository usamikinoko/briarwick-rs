import { BookOpen } from 'lucide-solid'
import NotesWorkspace from '$lib/components/notes/NotesWorkspace'
import { appConfig } from '$lib/stores/app-config.svelte'
import { notes } from '$lib/stores/notes.svelte'

export default function NotesPage() {
  return (
    <NotesWorkspace
      store={notes}
      root={appConfig.notesRoot}
      icon={BookOpen}
      title="知识仓库"
      hint="左侧是 markdown 文件树，点开一篇即可编辑；右键可以新建、改名或删除。"
    />
  )
}

import { Match, onMount, Show, Switch } from 'solid-js'
import SectionPlaceholder from '$lib/components/settings/SectionPlaceholder'
import SettingsNav from '$lib/components/settings/SettingsNav'
import { sectionLabel } from '$lib/components/settings/sections'
import AppearanceSection from '$lib/components/settings/sections/AppearanceSection'
import DashboardSection from '$lib/components/settings/sections/DashboardSection'
import GeneralSection from '$lib/components/settings/sections/GeneralSection'
import ImageSection from '$lib/components/settings/sections/ImageSection'
import ImagingSection from '$lib/components/settings/sections/ImagingSection'
import JournalSection from '$lib/components/settings/sections/JournalSection'
import MusicSection from '$lib/components/settings/sections/MusicSection'
import NotesSection from '$lib/components/settings/sections/NotesSection'
import { Button } from '$lib/components/ui/button'
import { cancelDraft, commitDraft, resetDraft, settingsDraft } from '$lib/stores/settings-draft.svelte'
import { preference } from '$lib/stores/usage.svelte'
import { cn } from '$lib/utils/cn'

export default function SettingsPage() {
  onMount(() => resetDraft())

  const section = () => preference.settingsSection
  const dirty = () => settingsDraft.dirty
  const saveState = () => settingsDraft.state

  const editable = () =>
    section() === 'image' ||
    section() === 'imaging' ||
    section() === 'notes' ||
    section() === 'journal' ||
    section() === 'music'

  return (
    <section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="设置">
      <header class="flex h-11 shrink-0 items-center border-b border-line px-4">
        <h1 class="text-[18px] font-bold leading-7 text-foreground">设置</h1>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <div class="mx-auto flex w-full max-w-[980px] items-start gap-8 px-6 py-8">
          <SettingsNav />

          <div class="flex min-w-0 flex-1 flex-col gap-8">
            <Switch fallback={<SectionPlaceholder title={sectionLabel(section())} />}>
              <Match when={section() === 'general'}>
                <GeneralSection />
              </Match>
              <Match when={section() === 'appearance'}>
                <AppearanceSection />
              </Match>
              <Match when={section() === 'image'}>
                <ImageSection />
              </Match>
              <Match when={section() === 'imaging'}>
                <ImagingSection />
              </Match>
              <Match when={section() === 'notes'}>
                <NotesSection />
              </Match>
              <Match when={section() === 'journal'}>
                <JournalSection />
              </Match>
              <Match when={section() === 'music'}>
                <MusicSection />
              </Match>
              <Match when={section() === 'dashboard'}>
                <DashboardSection />
              </Match>
            </Switch>
          </div>
        </div>
      </div>

      <Show when={editable()}>
        <footer class="flex h-11 shrink-0 items-center justify-between gap-4 border-t border-line px-4">
          <p
            class={cn(
              'text-[13px] leading-5',
              saveState() === 'error' ? 'text-destructive' : 'text-muted-foreground'
            )}
            aria-live="polite"
          >
            <Show when={dirty() && saveState() === 'idle'}>配置已修改，确认后生效</Show>
            <Show when={saveState() === 'saving'}>正在保存…</Show>
            <Show when={saveState() === 'saved'}>已保存</Show>
            <Show when={saveState() === 'error'}>保存失败，请检查配置文件是否可写</Show>
          </p>

          <div class="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              class="h-8 min-w-14 px-4 text-[13px]"
              disabled={!dirty() || saveState() === 'saving'}
              onClick={cancelDraft}
            >
              取消
            </Button>
            <Button
              variant="solid"
              size="sm"
              class="h-8 min-w-14 px-4 text-[13px]"
              disabled={!dirty() || saveState() === 'saving'}
              onClick={() => void commitDraft()}
            >
              确认
            </Button>
          </div>
        </footer>
      </Show>
    </section>
  )
}

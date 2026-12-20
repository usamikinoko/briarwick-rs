import { EDITOR_FONT, EDITOR_WIDTH, IMAGE_HEIGHT, type NoteScope } from '@ipc/contract'
import HotkeySettings from '$lib/components/settings/HotkeySettings'
import SettingsGroup from '$lib/components/settings/SettingsGroup'
import SettingsRange from '$lib/components/settings/SettingsRange'
import SettingsRow from '$lib/components/settings/SettingsRow'
import SettingsSelect from '$lib/components/settings/SettingsSelect'
import SettingsSwitch from '$lib/components/settings/SettingsSwitch'
import { notesPrefs } from '$lib/stores/notes-prefs.svelte'
import { theme } from '$lib/stores/theme.svelte'
import { MARKDOWN_THEMES } from '$lib/theme/markdown'

export default function EditorPrefsGroup(props: { scope: NoteScope }) {
  return (
    <>
      <SettingsGroup title="编辑器">
        <SettingsRow label="显示行号" hint="关掉后正文左端不再留出数字栏，适合只读或投屏。">
          <SettingsSwitch
            checked={notesPrefs.lineNumbers}
            label="显示行号"
            onchange={(next) => (notesPrefs.lineNumbers = next)}
          />
        </SettingsRow>

        <SettingsRow
          label="悬浮目录"
          hint="编辑区右端浮出的标题索引，收起时是一条窄槽，悬停展开；关掉后只留正文。"
        >
          <SettingsSwitch
            checked={notesPrefs.outline}
            label="悬浮目录"
            onchange={() => notesPrefs.toggleOutline()}
          />
        </SettingsRow>

        <SettingsRow
          label="编辑区字数"
          hint="编辑区右下角浮出词数与字符数，随正文更新；词数按汉字与英文单词计。"
        >
          <SettingsSwitch
            checked={notesPrefs.editorStats}
            label="编辑区字数"
            onchange={(next) => (notesPrefs.editorStats = next)}
          />
        </SettingsRow>

        <SettingsRow
          label="文件树字数"
          hint="文件树每一项右端显示该笔记的词数，目录显示其中所有笔记的合计。"
        >
          <SettingsSwitch
            checked={notesPrefs.treeWords}
            label="文件树字数"
            onchange={(next) => (notesPrefs.treeWords = next)}
          />
        </SettingsRow>

        <SettingsRow
          label="空行额外行高"
          hint="没有文字的空行抬到正文行高的 1.5 倍，段落之间的缝更容易分辨；代码块内的空行不受影响。"
        >
          <SettingsSwitch
            checked={notesPrefs.blankLineHeight}
            label="空行额外行高"
            onchange={(next) => (notesPrefs.blankLineHeight = next)}
          />
        </SettingsRow>

        <SettingsRow label="正文宽度" hint="一行太长会难以回视；窗口偏窄时仍会自动收缩到可用宽度。">
          <SettingsRange
            value={notesPrefs.width}
            min={EDITOR_WIDTH.min}
            max={EDITOR_WIDTH.max}
            step={EDITOR_WIDTH.step}
            ariaLabel="正文宽度（像素）"
            onchange={(next) => (notesPrefs.width = next)}
          />
        </SettingsRow>

        <SettingsRow label="字体大小" hint="调整编辑器正文的显示字号，范围 12px 到 24px。">
          <SettingsRange
            value={notesPrefs.fontSize(props.scope)}
            min={EDITOR_FONT.min}
            max={EDITOR_FONT.max}
            step={EDITOR_FONT.step}
            ariaLabel="编辑器字体大小（像素）"
            onchange={(next) => notesPrefs.setFontSize(props.scope, next)}
          />
        </SettingsRow>

        <SettingsRow
          label="图像最大高度"
          hint="竖图按这个高度截断，横图仍按行宽铺满；正文里的图像预览会立刻跟着变。"
        >
          <SettingsRange
            value={notesPrefs.imageMaxHeight}
            min={IMAGE_HEIGHT.min}
            max={IMAGE_HEIGHT.max}
            step={IMAGE_HEIGHT.step}
            ariaLabel="图像最大高度（像素）"
            onchange={(next) => (notesPrefs.imageMaxHeight = next)}
          />
        </SettingsRow>

        <SettingsRow
          label="图像布局语法"
          hint="打开后，正文里 ```image-layout-a 到 -f 的围栏块会排成拼版（等宽横排、田字、上下无缝）。关掉则原样显示为代码块。"
        >
          <SettingsSwitch
            checked={notesPrefs.imageLayout(props.scope)}
            label="图像布局语法"
            onchange={(next) => notesPrefs.setImageLayout(props.scope, next)}
          />
        </SettingsRow>

        <SettingsRow
          label="Markdown 主题"
          hint="正文与代码块的配色方案，明暗跟随界面配色自动切换。"
          last
        >
          <SettingsSelect
            value={theme.markdown}
            options={MARKDOWN_THEMES}
            ariaLabel="Markdown 主题"
            onchange={(next) => (theme.markdown = next)}
          />
        </SettingsRow>
      </SettingsGroup>

      <HotkeySettings />
    </>
  )
}

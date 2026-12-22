import { EDITOR_FONT, EDITOR_WIDTH, IMAGE_HEIGHT, type NoteScope } from '@ipc/contract'
import { preference, rememberUsage } from './usage.svelte'

function clampWidth(value: number): number {
  const stepped = Math.round(value / EDITOR_WIDTH.step) * EDITOR_WIDTH.step
  return Math.min(Math.max(stepped, EDITOR_WIDTH.min), EDITOR_WIDTH.max)
}

function clampHeight(value: number): number {
  const stepped = Math.round(value / IMAGE_HEIGHT.step) * IMAGE_HEIGHT.step
  return Math.min(Math.max(stepped, IMAGE_HEIGHT.min), IMAGE_HEIGHT.max)
}

export const notesPrefs = {
  get outline(): boolean {
    return preference.outline
  },
  toggleOutline(): void {
    rememberUsage({ outline: !preference.outline })
  },
  get lineNumbers(): boolean {
    return preference.lineNumbers
  },
  set lineNumbers(next: boolean) {
    rememberUsage({ lineNumbers: next })
  },
  get blankLineHeight(): boolean {
    return preference.blankLineHeight
  },
  set blankLineHeight(next: boolean) {
    rememberUsage({ blankLineHeight: next })
  },
  get width(): number {
    return preference.editorWidth
  },
  set width(next: number) {
    rememberUsage({ editorWidth: clampWidth(next) })
  },
  get editorStats(): boolean {
    return preference.editorStats
  },
  toggleEditorStats(): void {
    rememberUsage({ editorStats: !preference.editorStats })
  },
  set editorStats(next: boolean) {
    rememberUsage({ editorStats: next })
  },
  get treeWords(): boolean {
    return preference.treeWords
  },
  set treeWords(next: boolean) {
    rememberUsage({ treeWords: next })
  },
  get hotkeys(): Readonly<Record<string, string>> {
    return preference.noteHotkeys
  },
  get imageMaxHeight(): number {
    return preference.imageMaxHeight
  },
  set imageMaxHeight(next: number) {
    rememberUsage({ imageMaxHeight: clampHeight(next) })
  },
  fontSize(scope: NoteScope): number {
    return scope === 'notes' ? preference.notesFontSize : preference.journalFontSize
  },
  setFontSize(scope: NoteScope, next: number): void {
    const value = Math.min(Math.max(Math.round(next), EDITOR_FONT.min), EDITOR_FONT.max)
    rememberUsage(scope === 'notes' ? { notesFontSize: value } : { journalFontSize: value })
  },
  imageLayout(scope: NoteScope): boolean {
    return scope === 'notes' ? preference.notesImageLayout : preference.journalImageLayout
  },
  setImageLayout(scope: NoteScope, next: boolean): void {
    rememberUsage(scope === 'notes' ? { notesImageLayout: next } : { journalImageLayout: next })
  }
}

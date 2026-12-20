/** markdown 配色主题：id 与 styles/markdown 下的目录名一一对应。 */
export interface MarkdownTheme {
  readonly id: string
  readonly name: string
}

export const MARKDOWN_THEMES: readonly MarkdownTheme[] = [{ id: 'default', name: 'Default' }]

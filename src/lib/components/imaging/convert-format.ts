import type { EncodeExt } from './image-canvas'

/**
 * 格式转换的参数与取值换算。
 *
 * 这里只有纯函数与常量：面板选什么、最终交给编码器什么，两边看的是同一份表。
 * 体积档位一律用准确的数字说话，不写「高质量」「小体积」这类含糊的词。
 */

export type ConvertFormatId = 'keep' | 'png' | 'jpg' | 'webp'

export interface ConvertParams {
  format: ConvertFormatId
  /** 体积档位的 id：原图表示不设上限，其余是明确的字节数。 */
  volume: string
}

export const CONVERT_FORMATS: readonly { readonly id: ConvertFormatId; readonly name: string }[] = [
  { id: 'keep', name: '保持原格式' },
  { id: 'png', name: 'PNG' },
  { id: 'jpg', name: 'JPG' },
  { id: 'webp', name: 'WEBP' }
]

export interface VolumePreset {
  readonly id: string
  readonly name: string
  /** 0 表示不设体积上限。 */
  readonly bytes: number
}

export const VOLUME_PRESETS: readonly VolumePreset[] = [
  { id: 'raw', name: '原图', bytes: 0 },
  { id: '2mb', name: '2MB', bytes: 2 * 1024 * 1024 },
  { id: '1mb', name: '1MB', bytes: 1024 * 1024 },
  { id: '512kb', name: '512KB', bytes: 512 * 1024 }
]

/** 有损格式的天花板：不设体积上限时用它，压体积时让二分从这个上限往下找。 */
export const QUALITY_CEILING = 0.95

export const DEFAULT_PARAMS: ConvertParams = { format: 'keep', volume: 'raw' }

/** 浏览器能解出来的常见格式；源是 SVG 这类没法原样再编的，保持原格式时退回 PNG。 */
const EXT_BY_MIME: Readonly<Record<string, EncodeExt>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp'
}

export function extOfMime(mime: string, name = ''): EncodeExt {
  const lowered = mime.trim().toLowerCase()
  if (EXT_BY_MIME[lowered]) return EXT_BY_MIME[lowered]

  const suffix = name.split('.').pop()?.toLowerCase() ?? ''
  if (suffix === 'jpg' || suffix === 'jpeg') return 'jpg'
  if (suffix === 'webp') return 'webp'
  return 'png'
}

export function mimeOf(ext: EncodeExt): string {
  if (ext === 'jpg') return 'image/jpeg'
  if (ext === 'webp') return 'image/webp'
  return 'image/png'
}

export function formatLabel(mime: string, name = ''): string {
  const suffix = name.split('.').pop()?.toLowerCase() ?? ''
  if (suffix) return suffix.toUpperCase()
  return (mime.split('/').pop() ?? 'IMG').toUpperCase()
}

/** 目标格式；「保持原格式」跟着源文件走。 */
export function targetOf(format: ConvertFormatId, sourceMime: string, name = ''): EncodeExt {
  if (format === 'keep') return extOfMime(sourceMime, name)
  return format
}

export function volumeOf(id: string): VolumePreset {
  return VOLUME_PRESETS.find((preset) => preset.id === id) ?? VOLUME_PRESETS[0]
}

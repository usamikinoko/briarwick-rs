import type { Component } from 'solid-js'
import type { LucideProps } from 'lucide-solid'
import { Combine, Crop, FileOutput, Sparkles } from 'lucide-solid'

export type ImagingToolId = 'crop' | 'stitch' | 'convert' | 'upscale'

export interface ImagingTool {
  readonly id: ImagingToolId
  readonly label: string
  readonly icon: Component<LucideProps>
}

export const IMAGING_TOOLS: readonly ImagingTool[] = [
  { id: 'crop', label: '图像裁剪', icon: Crop },
  { id: 'stitch', label: '图像拼接', icon: Combine },
  { id: 'convert', label: '图像格式转换', icon: FileOutput },
  { id: 'upscale', label: '清晰度提升', icon: Sparkles }
]

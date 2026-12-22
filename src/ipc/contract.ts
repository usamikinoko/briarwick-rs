/**
 * 主进程与渲染进程之间的共享契约。
 *
 * 这里是唯一的真实来源：通道名、数据结构与桥接口都在此声明，
 * 主进程的通道注册、预加载的桥实现、渲染层的类型引用都从它派生。
 */

/** IPC 通道名，统一前缀避免与其他模块的通道冲突。 */
export const IPC = {
  windowMinimize: 'briarwick:window:minimize',
  windowClose: 'briarwick:window:close',
  windowGetState: 'briarwick:window:get-state',
  windowToggleFullscreen: 'briarwick:window:toggle-fullscreen',
  windowToggleMaximize: 'briarwick:window:toggle-maximize',
  windowStateChanged: 'briarwick:window:state-changed',
  windowFlushRequest: 'briarwick:window:flush-request',
  windowFlushDone: 'briarwick:window:flush-done',
  systemMemory: 'briarwick:system:memory',
  systemOpenExternal: 'briarwick:system:open-external',
  systemDataDir: 'briarwick:system:data-dir',
  systemOpenDataDir: 'briarwick:system:open-data-dir',
  appConfig: 'briarwick:app:config',
  appConfigUpdate: 'briarwick:app:config-update',
  appConfigChanged: 'briarwick:app:config-changed',
  appChangelog: 'briarwick:app:changelog',
  usageRead: 'briarwick:usage:read',
  usageSave: 'briarwick:usage:save',
  libraryListing: 'briarwick:library:listing',
  libraryCreateFolder: 'briarwick:library:create-folder',
  libraryRenameFolder: 'briarwick:library:rename-folder',
  libraryDeleteFolder: 'briarwick:library:delete-folder',
  libraryMoveFolder: 'briarwick:library:move-folder',
  libraryRenameImage: 'briarwick:library:rename-image',
  libraryDeleteImage: 'briarwick:library:delete-image',
  libraryMoveImage: 'briarwick:library:move-image',
  libraryCopyImage: 'briarwick:library:copy-image',
  libraryShowInFolder: 'briarwick:library:show-in-folder',
  libraryUpload: 'briarwick:library:upload',
  libraryUploadPreview: 'briarwick:library:upload-preview',
  libraryPaste: 'briarwick:library:paste',
  libraryPastePreview: 'briarwick:library:paste-preview',
  libraryImportProgress: 'briarwick:library:import-progress',
  libraryPickFolder: 'briarwick:library:pick-folder',
  imagingCopy: 'briarwick:imaging:copy',
  imagingPaste: 'briarwick:imaging:paste',
  imagingCopySource: 'briarwick:imaging:copy-source',
  imagingSave: 'briarwick:imaging:save',
  pastebinList: 'briarwick:pastebin:list',
  pastebinCreate: 'briarwick:pastebin:create',
  pastebinUpdate: 'briarwick:pastebin:update',
  pastebinDelete: 'briarwick:pastebin:delete',
  pastebinCopy: 'briarwick:pastebin:copy',
  notesTree: 'briarwick:notes:tree',
  notesRead: 'briarwick:notes:read',
  notesWrite: 'briarwick:notes:write',
  notesCreate: 'briarwick:notes:create',
  notesRename: 'briarwick:notes:rename',
  notesDelete: 'briarwick:notes:delete',
  notesMove: 'briarwick:notes:move',
  notesShow: 'briarwick:notes:show',
  notesPasteImage: 'briarwick:notes:paste-image',
  notesPruneAttachments: 'briarwick:notes:prune-attachments',
  journalTree: 'briarwick:journal:tree',
  journalRead: 'briarwick:journal:read',
  journalWrite: 'briarwick:journal:write',
  journalCreate: 'briarwick:journal:create',
  journalRename: 'briarwick:journal:rename',
  journalDelete: 'briarwick:journal:delete',
  journalMove: 'briarwick:journal:move',
  journalShow: 'briarwick:journal:show',
  journalPasteImage: 'briarwick:journal:paste-image',
  journalPruneAttachments: 'briarwick:journal:prune-attachments',
  musicTree: 'briarwick:music:tree',
  musicCreate: 'briarwick:music:create',
  musicRename: 'briarwick:music:rename',
  musicDelete: 'briarwick:music:delete',
  musicMove: 'briarwick:music:move',
  musicShow: 'briarwick:music:show',
  syncStart: 'briarwick:sync:start',
  syncCancel: 'briarwick:sync:cancel',
  syncProgress: 'briarwick:sync:progress',
  logSnapshot: 'briarwick:log:snapshot',
  logAppend: 'briarwick:log:append',
  logStream: 'briarwick:log:stream',
  logPrune: 'briarwick:log:prune',
  dashboardSummary: 'briarwick:dashboard:summary',
  dashboardCollect: 'briarwick:dashboard:collect'
} as const

/** 窗口的可观测状态，也是渲染层需要回显的内容。 */
export interface WindowState {
  readonly fullscreen: boolean
}

/** 一次内存采样。bytes 为整个应用所有进程的工作集之和。 */
export interface MemorySnapshot {
  readonly bytes: number
  readonly sampledAt: number
}

/** 图像管理相关设置。 */
export interface ImageConfig {
  /** 图像资源根目录；为空表示尚未配置，此时图库不做任何扫描。 */
  readonly rootDir: string
  /** 上传/粘贴图像的体积上限（字节）；超过时提示压缩，默认 2MB。 */
  readonly maxUploadBytes: number
  /** 图库自己的云同步参数，与知识仓库互不影响。 */
  readonly sync: CosSyncConfig
}

/** 图像编辑相关设置。 */
export interface ImagingConfig {
  /** 成品下载目录；为空表示落到系统下载目录。 */
  readonly downloadDir: string
}

/** 知识仓库相关设置。 */
export interface NotesConfig {
  /** 知识仓库根目录；为空时该页只提示去设置里选目录。 */
  readonly rootDir: string
  /** 笔记自己的云同步参数，通常落在另一个存储桶。 */
  readonly sync: CosSyncConfig
}

/**
 * 流年碎记相关设置。
 *
 * 与知识仓库同构：一样是一棵 markdown 目录加一份独立的同步参数，
 * 分开只是为了日记不混进知识仓库的文件树里。
 */
export type JournalConfig = NotesConfig

/** 音乐播放相关设置：本地音乐根目录与独立的 COS 同步参数。 */
export type MusicConfig = NotesConfig

/** 两套 markdown 目录的标识：正文里的本地图像按它决定去哪个根目录取。 */
export type NoteScope = 'notes' | 'journal'

/**
 * COS 云同步设置。
 *
 * 参数取自 Remotely Save 的 S3 配置：腾讯云 COS 走 S3 兼容接口，
 * 同一套签名与列举语义可以原样搬过来。只保留单向上传真正用得上的项，
 * 加密、CORS 代理、分片并发这些在桌面端要么不适用、要么用不到。
 */
export interface CosSyncConfig {
  /** 服务地址，如 cos.ap-shanghai.myqcloud.com；不带协议与桶名。 */
  readonly endpoint: string
  /** 地域，参与签名，必须与地址一致。 */
  readonly region: string
  /** 存储桶名，含 APPID 后缀。 */
  readonly bucket: string
  /** SecretId。 */
  readonly accessKeyId: string
  /** SecretKey。 */
  readonly secretAccessKey: string
  /** 远端路径前缀；为空表示直接放在桶根目录。 */
  readonly remotePrefix: string
  /** 用 path-style 寻址（地址/桶名/对象）而不是桶名.地址。 */
  readonly forcePathStyle: boolean
  /** 为每层目录写一个零字节占位对象，方便在控制台里看到层级。 */
  readonly generateFolderObject: boolean
  /** 并发上传数。 */
  readonly concurrency: number
  /** 超过此字节数的文件直接跳过；小于等于 0 表示不限。 */
  readonly skipSizeLargerThan: number
  /** 删除远端存在、本地已不存在的对象，让桶成为图库的镜像。 */
  readonly deleteRemote: boolean
  /** 删除保护阈值：拟删除对象占比超过该百分比时中止整次同步。 */
  readonly protectModifyPercentage: number
}

/** 启动配置，对应根目录 config.yaml；字段缺失时由主进程补默认值。 */
export interface AppConfig {
  /** 项目名称，显示在标题栏、侧边栏与「关于」菜单。 */
  readonly name: string
  /** 版本号，与 package.json 解耦，便于在配置文件里单独调整。 */
  readonly version: string
  readonly window: {
    /** 启动时是否最大化（最大化保留系统任务栏，区别于全屏）。 */
    readonly maximize: boolean
  }
  readonly image: ImageConfig
  readonly imaging: ImagingConfig
  readonly notes: NotesConfig
  readonly journal: JournalConfig
  readonly music: MusicConfig
}

/** 可写回配置文件的部分：只开放设置页能改的字段，未出现的键保持原值。 */
export interface AppConfigPatch {
  readonly image?: {
    readonly rootDir?: string
    /** 上传/粘贴图像体积上限（字节）。 */
    readonly maxUploadBytes?: number
    readonly sync?: Partial<CosSyncConfig>
  }
  readonly imaging?: {
    /** 成品下载目录；传空串表示回到系统下载目录。 */
    readonly downloadDir?: string
  }
  readonly notes?: {
    readonly rootDir?: string
    readonly sync?: Partial<CosSyncConfig>
  }
  readonly journal?: {
    readonly rootDir?: string
    readonly sync?: Partial<CosSyncConfig>
  }
  readonly music?: {
    readonly rootDir?: string
    readonly sync?: Partial<CosSyncConfig>
  }
}

/**
 * 用户使用状态：关掉再打开要回到原样。
 *
 * 与 config.yaml 分开存：前者是用户偏好与功能依赖，后者是界面现场，
 * 混在一起会让配置文件在每次切页时都被重写。
 */
export interface UsageState {
  /** 当前页面标识，与渲染层的路由表同名字符串。 */
  readonly page: string
  readonly sidebarCollapsed: boolean
  /** 图像管理里最后停留的目录；为空表示回到根目录。 */
  readonly imageDir: string
  /** 图库卡片的尺寸档位，2 最小（7 列）、5 最大（4 列）。 */
  readonly cardSize: number
  /** 图库的排列方式，下次进来沿用。 */
  readonly sort: LibrarySort
  /** 图库的展示模式：网格或瀑布流，全局生效，不按目录分别记。 */
  readonly layout: LibraryLayout
  /** 设置页最后停在哪个分区。 */
  readonly settingsSection: SettingsSectionId
  /** 全局配色。 */
  readonly theme: ThemeMode
  /** 主题色：HSL 三元组字符串（"H S% L%"），可为标准七色或自定义取色结果。 */
  readonly primaryColor: string
  /** markdown 配色主题，取值是 styles/markdown 下的目录名。 */
  readonly markdownTheme: string
  readonly notesFontSize: number
  readonly journalFontSize: number
  /** 音乐播放：音乐结尾 3 秒是否淡出。 */
  readonly musicFade: boolean
  /** 音乐播放：音量，0 到 100。 */
  readonly musicVolume: number
  /** 知识仓库：悬浮目录是否展开。 */
  readonly outline: boolean
  /** 知识仓库：是否显示行号。 */
  readonly lineNumbers: boolean
  /** 知识仓库：没有文字的空行是否比正文高半倍。 */
  readonly blankLineHeight: boolean
  /** 知识仓库：正文列宽（像素）。 */
  readonly editorWidth: number
  /** 知识仓库：编辑区右下角是否浮出词数与字符数。 */
  readonly editorStats: boolean
  /** 知识仓库：文件树每一项右端是否显示该目录下的总词数。 */
  readonly treeWords: boolean
  /** 知识仓库：语法快捷键的改动，命令 id → 键名；缺项按默认值，空串表示解绑。 */
  readonly noteHotkeys: Readonly<Record<string, string>>
  /** 知识仓库：正文里图像的高度上限（像素），竖图按它截断。 */
  readonly imageMaxHeight: number
  /** 知识仓库：文件树的排列方式。 */
  readonly notesSort: NoteSortMode
  /** 流年碎记：文件树的排列方式。 */
  readonly journalSort: NoteSortMode
  /** 知识仓库：是否把 ```image-layout-x 围栏渲染成图片布局。 */
  readonly notesImageLayout: boolean
  /** 流年碎记：同上。 */
  readonly journalImageLayout: boolean
  /** 知识仓库：上次打开着的标签，按顺序存路径，重启后照原样打开。 */
  readonly notesTabs: readonly string[]
  /** 知识仓库：上次停在哪个标签；为空表示没有。 */
  readonly notesActive: string
  /** 流年碎记：同 notesTabs。 */
  readonly journalTabs: readonly string[]
  /** 流年碎记：上次停在哪篇。 */
  readonly journalActive: string
  /** 全量看板：启动、退出与每晚 23:59 是否自动统计。 */
  readonly dashboardAuto: boolean
  /** 全量看板：是否展示四个数据卡片。 */
  readonly dashCards: boolean
  /** 全量看板：是否展示本周数据。 */
  readonly dashRecent: boolean
  /** 全量看板：是否展示热力图。 */
  readonly dashHeat: boolean
}

/** 文件树的排列方式：目录在前，同一类里按名称正序或逆序。 */
export type NoteSortMode = 'name-asc' | 'name-desc'

/** 全局配色：亮色是默认值，暗色整套换一份令牌。 */
export type ThemeMode = 'light' | 'dark'

/**
 * 主题色预设：标准七色的 HSL 三元组，与 UsageState.primaryColor 的存储格式一致。
 * 亮色基准保证压在纯白按钮上时白字仍可读；暗色下由渲染层自动提亮。
 */
export const PRIMARY_COLORS = [
  { id: 'neutral', name: '中性', value: '0 0% 41%' },
  { id: 'red', name: '红', value: '0 70% 52%' },
  { id: 'orange', name: '橙', value: '24 82% 48%' },
  { id: 'yellow', name: '黄', value: '43 88% 42%' },
  { id: 'green', name: '绿', value: '145 48% 40%' },
  { id: 'cyan', name: '青', value: '187 76% 38%' },
  { id: 'blue', name: '蓝', value: '232 72% 52%' },
  { id: 'purple', name: '紫', value: '262 58% 52%' }
] as const

/** 默认主题色：与外观分区的蓝色一致。 */
export const DEFAULT_PRIMARY_COLOR = '0 0% 41%'

/** 设置页左侧导航的分区。 */
export type SettingsSectionId =
  | 'general'
  | 'appearance'
  | 'image'
  | 'imaging'
  | 'notes'
  | 'journal'
  | 'music'
  | 'pastebin'
  | 'logs'
  | 'dashboard'

/** 热力图覆盖近一年：以今天为最后一格，往前倒推 370 天，共 371 格真实数据。 */
export const DASHBOARD_HEAT_DAYS = 371

/** 近一周水平增减图的天数。 */
export const DASHBOARD_RECENT_DAYS = 7

/** 一天的净变化：正数是净增，负数是净减；字数与张数共用这一种形状。 */
export interface DailyDelta {
  readonly date: string
  readonly net: number
}

/** 知识仓库的看板数据：四张卡片要的四个数，加上两段按天序列。 */
export interface DashboardNotes {
  /** 今日净字数：同一天反复删改只按首尾差算一次。 */
  readonly today: number
  /** 连续写作天数，今天还没写就从前一天往前数。 */
  readonly streak: number
  /** 近一个月净字数之和。 */
  readonly monthWords: number
  /** 近一个月有改动的文件数量。 */
  readonly monthFiles: number
  /** 热力图用的按天序列：以今天为最后一格、往前 370 天，首尾空位由渲染层补成整周。 */
  readonly heat: readonly DailyDelta[]
  /** 本周的按天序列，由近到远共 7 天，已按天补零。 */
  readonly recent: readonly DailyDelta[]
}

/** 图像管理的看板数据：一张热力图。 */
export interface DashboardImages {
  readonly heat: readonly DailyDelta[]
}

/** 流年碎记的看板数据：四张卡片要的四个数，加一段按天序列。 */
export interface DashboardJournal {
  /** 连续记录天数，今天还没写就从前一天往前数。 */
  readonly streak: number
  /** 近一个月的净字数。 */
  readonly monthWords: number
  /** 近一年的净字数。 */
  readonly yearWords: number
  /** 近一年写过日记的天数。 */
  readonly yearDays: number
  readonly heat: readonly DailyDelta[]
}

/** 一次看板汇总：数值都在主进程算好，渲染层只负责画。 */
export interface DashboardSummary {
  readonly notes: DashboardNotes
  readonly journal: DashboardJournal
  readonly images: DashboardImages
  /** 上一次统计的时刻（毫秒），从未统计过为 0。 */
  readonly collectedAt: number
}

/** 正文列宽的可调区间：下限是原来的 720，上限再宽一行字就难以回视。 */
export const EDITOR_WIDTH = { min: 720, max: 880, step: 20 } as const

export const EDITOR_FONT = { min: 12, max: 24, step: 1, default: 14 } as const

/** 正文里图像的显示高度上限：竖图不至于把一屏撑成一张，宽图仍按行宽铺满。 */
export const IMAGE_HEIGHT = { min: 120, max: 640, step: 20 } as const

/** 图库排列方式：按名称或按目录内图像总数，各分正逆两向。 */
export type LibrarySort = 'name-asc' | 'name-desc' | 'count-asc' | 'count-desc'

/** 展示模式：对齐的网格，或按原图比例排的瀑布流。全局一份，不按目录记。 */
export type LibraryLayout = 'grid' | 'masonry'

/** 文件树里的一个目录节点。imageCount 为含子目录在内的图像总数。 */
export interface FolderPreviewImage {
  readonly path: string
  readonly modifiedAt: number
}

export interface LibraryFolder {
  readonly name: string
  readonly path: string
  readonly imageCount: number
  /** 直属子目录数量，用来判断这一层还要不要展开箭头。 */
  readonly folderCount: number
  readonly previewImages: readonly FolderPreviewImage[]
}

/** 图库里的一张图，只带列表需要的元信息，图像本体走缩略图协议。 */
export interface LibraryImage {
  readonly name: string
  readonly path: string
  readonly size: number
  readonly modifiedAt: number
  /**
   * 原图像素尺寸，只在「目录里没有子目录」时才读。
   *
   * 瀑布流要按每张图自身的宽高比算列高，没有它就排不出版面；而带子目录
   * 的目录一律走网格，读尺寸纯属浪费，所以做成可选字段。
   */
  readonly width?: number
  readonly height?: number
}

/** 一次目录读取的结果：子目录 + 直属图像。 */
export interface LibraryListing {
  readonly rootDir: string
  readonly path: string
  readonly folders: readonly LibraryFolder[]
  readonly images: readonly LibraryImage[]
  readonly covers: readonly string[]
}

/** 图库操作失败的原因，渲染层据此给出对应文案而不必解析错误串。 */
export type LibraryErrorCode =
  | 'no-root'
  | 'missing-root'
  | 'outside-root'
  | 'invalid-name'
  | 'exists'
  | 'no-image'
  | 'failed'

export type LibraryOutcome =
  | {
      readonly ok: true
      readonly listing: LibraryListing
      /** 本次写入的图像数量，上传与粘贴用来提示结果。 */
      readonly added?: number
    }
  | { readonly ok: false; readonly code: LibraryErrorCode; readonly detail?: string }

/** 上传预览：弹出文件选择框后回传候选文件，体积检查由渲染层决定后再导入。 */
export type UploadPreview =
  | { readonly canceled: true }
  | { readonly canceled: false; readonly dir: string; readonly files: readonly UploadCandidate[] }

export interface UploadCandidate {
  readonly path: string
  readonly name: string
  readonly size: number
}

/** 粘贴预览：读取剪贴板图像，只回传体积，落盘等渲染层定夺。 */
export type PastePreview =
  | { readonly ok: false; readonly code: LibraryErrorCode }
  | { readonly ok: true; readonly size: number; readonly width?: number; readonly height?: number }

/** 导入进度：压缩与写入过程中逐张回传。 */
export interface ImportProgress {
  readonly done: number
  readonly total: number
  readonly current: string
  /** 当前图像处理进度百分比；缺省时按 done/total 计算。 */
  readonly percent?: number
}

/** 导入选项：压缩时统一转 PNG 并尽量贴近体积阈值。 */
export interface ImportOptions {
  readonly compress: boolean
}

/**
 * 只回报成败的操作结果。
 *
 * 重命名、删除、移动这类动作改动的是目录结构本身，渲染层拿旧路径也拼不出
 * 新的视图，与其回一份可能已经过期的列表，不如让它统一重读一次。
 */
export type LibraryActionResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: LibraryErrorCode; readonly detail?: string }

/**
 * 贴文的用途分类。
 *
 * 只影响展示与检索，不改变存储方式：一条密钥与一段普通文字在磁盘上
 * 是同样的 JSON 字段，分类是给人看的。
 */
export type PastebinKind = 'text' | 'prompt' | 'key'

/** 贴文简仓里的一条记录。 */
export interface PastebinEntry {
  readonly id: string
  readonly title: string
  readonly content: string
  readonly kind: PastebinKind
  /** 置顶的排在最前，方便放常用的 Prompt 或密钥。 */
  readonly pinned: boolean
  readonly createdAt: number
  readonly updatedAt: number
}

/** 新建贴文时的入参。 */
export interface PastebinDraft {
  readonly title: string
  readonly content: string
  readonly kind: PastebinKind
}

/** 修改贴文时只带改过的字段，未出现的保持原值。 */
export interface PastebinPatch {
  readonly title?: string
  readonly content?: string
  readonly kind?: PastebinKind
  readonly pinned?: boolean
}

export type PastebinErrorCode = 'empty' | 'missing' | 'too-large' | 'failed'

/** 新建或修改的结果：成功时回传落定后的那一条。 */
export type PastebinResult =
  | { readonly ok: true; readonly entry: PastebinEntry }
  | { readonly ok: false; readonly code: PastebinErrorCode; readonly detail?: string }

/** 删除只回报成败，列表由渲染层重新读取。 */
export type PastebinDeleteResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: PastebinErrorCode }

/**
 * 知识仓库里的一个节点。
 *
 * 整棵树一次读完：笔记仓库是文本文件，几千个文件的全量遍历也就几十毫秒，
 * 摊平成嵌套结构比按需拉子目录省掉一整套缓存与失效逻辑。
 */
export interface NoteNode {
  readonly name: string
  readonly path: string
  readonly kind: 'folder' | 'file'
  /** 仅目录有：直属的目录与文件，已按「目录在前、名称序」排好。 */
  readonly children?: readonly NoteNode[]
  /** 词数：文件是它自己的，目录是其中所有笔记的合计；读不到时缺省。 */
  readonly words?: number
}

export interface NoteTree {
  readonly rootDir: string
  readonly nodes: readonly NoteNode[]
}

export type NoteErrorCode =
  | 'no-root'
  | 'missing-root'
  | 'outside-root'
  | 'invalid-name'
  | 'exists'
  | 'too-large'
  | 'failed'

/** 结构类操作统一回传整棵树，渲染层不必自己拼接新路径。 */
export type NoteTreeResult =
  | { readonly ok: true; readonly tree: NoteTree }
  | { readonly ok: false; readonly code: NoteErrorCode; readonly detail?: string }

export interface NoteDocument {
  readonly path: string
  readonly content: string
  readonly modifiedAt: number
}

export type NoteReadResult =
  | { readonly ok: true; readonly document: NoteDocument }
  | { readonly ok: false; readonly code: NoteErrorCode }

export type NoteWriteResult =
  | { readonly ok: true; readonly modifiedAt: number; readonly words: number }
  | { readonly ok: false; readonly code: NoteErrorCode; readonly detail?: string }

/** 剪贴板图像落盘的结果：成功后给出可写进 markdown 的相对路径。 */
export type NoteImageResult =
  | { readonly ok: true; readonly path: string }
  | { readonly ok: false; readonly code: NoteErrorCode; readonly detail?: string }

/** 附件清理的结果：count 是命中的图像数，dryRun 时不动手。 */
export type NotePruneResult =
  | { readonly ok: true; readonly count: number }
  | { readonly ok: false; readonly code: NoteErrorCode; readonly detail?: string }

/** 同步的适用范围：图像图库、知识仓库、流年碎记与音乐共用同一套 COS 参数与引擎。 */
export type SyncScope = 'images' | 'notes' | 'journal' | 'music'

/** 同步所处的阶段，渲染层据此换提示文案。 */
export type SyncPhase =
  | 'scanning'
  | 'listing'
  | 'uploading'
  | 'deleting'
  | 'done'
  | 'failed'
  | 'canceled'

/** 同步进度，每完成一项就回传一次；计数全是累计值而不是增量。 */
export interface SyncProgress {
  readonly phase: SyncPhase
  /** 需要传输的对象总数；扫完本地与远端之后才确定。 */
  readonly total: number
  readonly done: number
  readonly skipped: number
  readonly failed: number
  readonly bytesTotal: number
  readonly bytesDone: number
  /** 正在处理的对象名（不含前缀），用来给出「正在做什么」的实感。 */
  readonly current: string
}

/** 同步失败的原因分类。 */
export type SyncErrorCode =
  | 'no-root'
  | 'missing-root'
  | 'not-configured'
  | 'auth'
  | 'network'
  | 'guard'
  | 'canceled'
  | 'failed'

/** 一次同步的最终结果，计数与进度同口径。 */
export interface SyncResult {
  readonly ok: boolean
  readonly code?: SyncErrorCode
  readonly detail?: string
  readonly uploaded: number
  readonly skipped: number
  readonly failed: number
  readonly deleted: number
  readonly bytes: number
  readonly elapsedMs: number
}

/** 开发日志中的一条记录。 */
export interface ChangelogItem {  readonly time: string
  readonly tag: string
  readonly text: string
}

/** 开发日志按天分组，一个日期对应一组条目。 */
export interface ChangelogDay {
  readonly date: string
  readonly items: readonly ChangelogItem[]
}

/** 日志等级，沿用传统四级，由低到高。 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

/** 一条运行日志。seq 是它在当天日志文件里的行号，可直接当行号用。 */
export interface LogEntry {
  readonly seq: number
  /** 毫秒时间戳，格式化交给展示层，传输层只保留原始值。 */
  readonly at: number
  readonly level: LogLevel
  /** 产生日志的模块，如 window / config / renderer。 */
  readonly scope: string
  readonly message: string
}

/** 一天一份日志文件，最多往回留这么多天（含今天）。 */
export const LOG_KEEP_DAYS = 7

/** 一次旧日志清理的结果，用于给用户一句交代。 */
export interface LogPruneResult {
  /** 删掉的文件数。 */
  readonly removed: number
  /** 仍在保留期内的文件数。 */
  readonly kept: number
}

/** 渲染层上报日志时的入参，序号与时间由主进程补齐。 */
export interface LogReport {
  readonly level: LogLevel
  readonly scope: string
  readonly message: string
}

/**
 * 一套 markdown 目录的读写能力。
 *
 * 知识仓库与流年碎记共用这一份形状，桥、通道与渲染层因此只写一遍。
 */
export interface NotesBridge {
  /** 读取整棵目录树；结构变动后重新调用，避免渲染层自己推路径。 */
  tree(): Promise<NoteTreeResult>
  /** 读取一个 markdown 文件。 */
  read(path: string): Promise<NoteReadResult>
  /** 覆盖写入一个 markdown 文件。 */
  write(path: string, content: string): Promise<NoteWriteResult>
  /** 在目录下新建子目录或空文件（文件名会自动补 .md）。 */
  create(dirPath: string, name: string, kind: 'folder' | 'file'): Promise<NoteTreeResult>
  /** 重命名目录或文件；文件省略扩展名时保留 .md。 */
  rename(path: string, name: string): Promise<NoteTreeResult>
  /** 目录或文件移入系统回收站。 */
  remove(path: string): Promise<NoteTreeResult>
  /** 把目录或文件移动到另一个目录下。 */
  move(path: string, targetDir: string): Promise<NoteTreeResult>
  /** 在系统资源管理器里定位到该目录。 */
  reveal(path: string): Promise<void>
  /** 把剪贴板里的图像写进 .attachments/images/<yyyyMM>/，回传写进正文的相对路径。 */
  pasteImage(bytes: ArrayBuffer): Promise<NoteImageResult>
  /** 统计或清理 .attachments/images 下没有被任何笔记引用的图像。 */
  pruneAttachments(dryRun: boolean): Promise<NotePruneResult>
}

/** 音乐目录里的一个节点。 */
export interface MusicNode {
  readonly name: string
  readonly path: string
  readonly kind: 'folder' | 'file'
  readonly children?: readonly MusicNode[]
  /** 目录及其子目录下的音频总数；文件节点缺省。 */
  readonly tracks?: number
}

export interface MusicTree {
  readonly rootDir: string
  readonly nodes: readonly MusicNode[]
}

export type MusicErrorCode =
  | 'no-root'
  | 'missing-root'
  | 'outside-root'
  | 'invalid-name'
  | 'exists'
  | 'failed'

export type MusicTreeResult =
  | { readonly ok: true; readonly tree: MusicTree }
  | { readonly ok: false; readonly code: MusicErrorCode; readonly detail?: string }

/** 音乐播放的文件树读写能力。 */
export interface MusicBridge {
  tree(): Promise<MusicTreeResult>
  create(dirPath: string, name: string): Promise<MusicTreeResult>
  rename(path: string, name: string): Promise<MusicTreeResult>
  remove(path: string): Promise<MusicTreeResult>
  move(path: string, targetDir: string): Promise<MusicTreeResult>
  reveal(path: string): Promise<void>
}

/**
 * 要把哪一张图复制进剪贴板。
 *
 * 本地附件给绝对路径；正文里的相对引用要带上 scope，由主进程按对应根目录
 * 还原并校验。远程地址不带 scope。
 */
export interface ImageSource {
  readonly scope?: NoteScope
  readonly src: string
}

/**
 * 图像编辑的剪贴板与下载能力。
 *
 * 图像在渲染层是 canvas，成品是一段编码后的字节；写剪贴板与落盘这两件事
 * 只能由主进程做（`navigator.clipboard` 与浏览器的下载目录在打包后的
 * file:// 页面上都不稳），所以两边只交换字节，不交换文件路径。
 */
/**
 * 成品下载的结果。
 *
 * 目录与文件名都由主进程定：渲染层拿到的 path 就是最终落点，
 * 提示卡片上写的名字不会与实际文件差一个后缀。
 */
export type ImageDownloadResult =
  | { readonly ok: true; readonly path: string }
  | { readonly ok: false; readonly detail?: string }

export interface ImagingBridge {
  /** 把 PNG 字节写进系统剪贴板；系统不接受这张图时返回 false。 */
  copyImage(bytes: Uint8Array): Promise<boolean>
  /** 读剪贴板里的第一张图像（PNG 字节）；剪贴板里没有图像时返回 null。 */
  pasteImage(): Promise<Uint8Array | null>
  /**
   * 直接按来源复制一张图（正文里右键「复制」走这条）。
   *
   * 取字节这一步放在主进程：渲染层 fetch 自定义协议属于跨源请求，会被
   * CORS 拦下；主进程既没有这层限制，也正好复用附件目录的校验。
   */
  copySource(input: ImageSource): Promise<boolean>
  /** 静默写进设置里的下载目录，文件名统一为 briarwick-yymmddhhmmss；不弹系统目录框。 */
  saveImage(bytes: Uint8Array, ext: string): Promise<ImageDownloadResult>
}

/** 预加载脚本注入到 window.briarwick 的能力集合。 */
export interface BriarwickBridge {
  readonly window: {
    /** 隐藏窗口（最小化到任务栏）。 */
    minimize(): void
    /** 关闭窗口。 */
    close(): void
    /** 主动查询一次窗口状态。 */
    getState(): Promise<WindowState>
    /** 在全屏与窗口化之间切换，并返回切换后的状态。 */
    toggleFullscreen(): Promise<WindowState>
    toggleMaximize(): Promise<void>
    /** 订阅窗口状态变化，返回取消订阅函数。 */
    onStateChange(listener: (state: WindowState) => void): () => void
    /**
     * 关窗前的落盘请求。
     *
     * 主进程先把这次 close 拦下，等这里把攒着的改动写完再放行；渲染层收尾
     * 完必须调一次 flushComplete，否则主进程只能等到超时强关。
     */
    onFlushRequest(listener: () => void): () => void
    /** 告诉主进程「攒着的都写完了，可以关」。 */
    flushComplete(): void
  }
  readonly system: {
    /** 读取一次应用内存占用。 */
    readMemory(): Promise<MemorySnapshot>
    /** 用系统默认浏览器打开一个 http(s) 地址，其他协议由主进程拒绝。 */
    openExternal(url: string): Promise<void>
    /** 本机数据目录（设置、统计与贴文的落点），用于备份与迁移。 */
    dataDir(): Promise<string>
    /** 在系统文件管理器中打开数据目录。 */
    openDataDir(): Promise<void>
  }
  readonly app: {
    /** 读取启动配置。 */
    getConfig(): Promise<AppConfig>
    /** 写回设置页的改动，返回落盘后的完整配置。 */
    updateConfig(patch: AppConfigPatch): Promise<AppConfig>
    /** 订阅配置变化，返回取消订阅函数。 */
    onConfigChange(listener: (config: AppConfig) => void): () => void
    /** 读取 update.yaml 解析后的开发日志。 */
    getChangelog(): Promise<readonly ChangelogDay[]>
  }
  readonly usage: {
    /** 读取上一次退出时的界面状态。 */
    read(): Promise<UsageState>
    /** 保存界面状态，由主进程合并写盘。 */
    save(state: UsageState): Promise<UsageState>
  }
  readonly library: {
    /** 读取指定目录（须位于图像资源根目录内）的直属内容。 */
    listing(path: string): Promise<LibraryOutcome>
    /** 在指定目录下新建子目录。 */
    createFolder(path: string, name: string): Promise<LibraryOutcome>
    /** 重命名目录，新名字不能与同级重名。 */
    renameFolder(path: string, name: string): Promise<LibraryActionResult>
    /** 把目录连同内容移入系统回收站。 */
    deleteFolder(path: string): Promise<LibraryActionResult>
    /** 把目录移动到另一个目录下，成为它的子目录。 */
    moveFolder(path: string, targetDir: string): Promise<LibraryActionResult>
    /** 重命名图像文件，省略扩展名时保留原扩展名。 */
    renameImage(path: string, name: string): Promise<LibraryActionResult>
    /** 把图像文件移入系统回收站。 */
    deleteImage(path: string): Promise<LibraryActionResult>
    /** 把图像移进另一个目录，并按目标目录名重命名。 */
    moveImage(path: string, targetDir: string): Promise<LibraryActionResult>
    /** 把图像写入剪贴板，可直接粘贴到其他应用。 */
    copyImage(path: string): Promise<LibraryActionResult>
    /** 在系统文件管理器中定位到该图像（选中而非打开）。 */
    showInFolder(path: string): Promise<void>
    /** 选择本地图片并复制到指定目录。 */
    upload(path: string): Promise<LibraryOutcome>
    /** 弹出文件选择框，回传候选文件供体积检查，不落地。 */
    uploadPreview(path: string): Promise<UploadPreview>
    /** 读取剪贴板图像并写入指定目录。 */
    paste(path: string): Promise<LibraryOutcome>
    /** 读取剪贴板图像体积，供体积检查，不落地。 */
    pastePreview(): Promise<PastePreview>
    /** 按选项导入上传候选（compress 时压缩转 PNG）。 */
    importUpload(dir: string, files: readonly UploadCandidate[], options: ImportOptions): Promise<LibraryOutcome>
    /** 按选项导入剪贴板图像。 */
    importPaste(dir: string, options: ImportOptions): Promise<LibraryOutcome>
    /** 订阅导入进度，返回取消订阅函数。 */
    onImportProgress(listener: (progress: ImportProgress) => void): () => void
    /** 弹出目录选择框，返回选中的绝对路径，取消则返回 null。 */
    pickFolder(title?: string): Promise<string | null>
    /** 切换某张直属图片是否作为目录封面，返回该目录新的封面列表。 */
    toggleFolderCover(folder: string, image: string): Promise<readonly string[]>
  }
  readonly logs: {
    /** 取一次内存中的历史日志，进入页面时先铺满再增量。 */
    read(): Promise<readonly LogEntry[]>
    /** 从渲染层补一条日志，前端异常因此也能进同一份文件。 */
    report(input: LogReport): void
    /** 订阅后续日志，返回取消订阅函数。 */
    onEntry(listener: (entry: LogEntry) => void): () => void
    /** 删掉保留天数之外的日志文件，今天的文件不动。 */
    prune(): Promise<LogPruneResult>
  }
  readonly pastebin: {
    /** 读取全部贴文，主进程按新建顺序返回，排序交给展示层。 */
    list(): Promise<readonly PastebinEntry[]>
    /** 新建一条贴文；正文为空会被拒绝。 */
    create(draft: PastebinDraft): Promise<PastebinResult>
    /** 修改一条贴文，只改传入的字段。 */
    update(id: string, patch: PastebinPatch): Promise<PastebinResult>
    /** 删除一条贴文，不可恢复。 */
    remove(id: string): Promise<PastebinDeleteResult>
    /** 把文本写入系统剪贴板。 */
    copy(text: string): Promise<void>
  }
  readonly notes: NotesBridge
  readonly journal: NotesBridge
  readonly music: MusicBridge
  readonly imaging: ImagingBridge
  readonly sync: {
    /** 开始一次本地到 COS 的同步；scope 决定同步哪一份目录。 */
    start(scope?: SyncScope): Promise<SyncResult>
    /** 请求中止，实际在下一次轮询时生效。 */
    cancel(scope?: SyncScope): void
    /** 订阅同步进度，返回取消订阅函数。 */
    onProgress(listener: (progress: SyncProgress) => void): () => void
  }
  readonly dashboard: {
    /** 读取看板汇总。 */
    summary(): Promise<DashboardSummary>
    /** 立刻统计一次并回传结果，用于设置页与看板页的刷新。 */
    collect(): Promise<DashboardSummary>
  }
}

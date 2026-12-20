/**
 * 上传历史：存最近 30 张原图。
 *
 * 放在渲染层的 IndexedDB 而不是主进程的目录里：这些图只服务于这个页面，
 * 没必要进用户的文件系统，也不必为它们再造一套通道与清理逻辑。图像本体
 * 与元信息分两个 store——列表只读元信息，几十毫秒内就能铺出整列缩略图。
 */
const DB_NAME = 'briarwick-imaging'
const DB_VERSION = 1
const META_STORE = 'meta'
const BLOB_STORE = 'blobs'
const AT_INDEX = 'at'

/** 历史里最多留几张；满了再上传会先删掉最旧的一张。 */
export const HISTORY_LIMIT = 30

export interface HistoryItem {
  readonly id: string
  readonly width: number
  readonly height: number
  readonly bytes: number
  readonly at: number
  /** 列表里直接用的缩略图 dataURL。 */
  readonly thumb: string
}

let pending: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (pending) return pending

  pending = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'id' }).createIndex(AT_INDEX, 'at')
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('indexeddb-failed'))
  }).catch((error) => {
    pending = null
    throw error
  })

  return pending
}

function run<T>(store: string, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(store, mode)
        const request = action(transaction.objectStore(store))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('indexeddb-failed'))
      })
  )
}

/** 最旧到最新的主键：判断要不要腾位、删哪一张都靠它。 */
function keysByAge(db: IDBDatabase): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(META_STORE, 'readonly').objectStore(META_STORE).index(AT_INDEX).openKeyCursor()
    const keys: string[] = []
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) {
        resolve(keys)
        return
      }
      keys.push(String(cursor.primaryKey))
      cursor.continue()
    }
    request.onerror = () => reject(request.error ?? new Error('indexeddb-failed'))
  })
}

/** 新的排在前面；读不到时当作空历史，页面照样能用。 */
export async function listHistory(): Promise<HistoryItem[]> {
  const items = await run<HistoryItem[]>(META_STORE, 'readonly', (store) => store.getAll())
  return items.sort((left, right) => right.at - left.at)
}

export async function readHistoryBlob(id: string): Promise<Blob | null> {
  const blob = await run<Blob | undefined>(BLOB_STORE, 'readonly', (store) => store.get(id))
  return blob ?? null
}

export async function dropHistory(id: string): Promise<void> {
  await Promise.all([
    run(BLOB_STORE, 'readwrite', (store) => store.delete(id)),
    run(META_STORE, 'readwrite', (store) => store.delete(id))
  ])
}

/**
 * 记一条上传，必要时先删最旧的。
 *
 * 两张表分开写：先落原图再落元信息，中途失败最多留下一个没人引用的 blob，
 * 不会出现「列表里有、点开却没图」的半条记录。
 */
export async function saveHistory(input: {
  readonly width: number
  readonly height: number
  readonly bytes: number
  readonly thumb: string
  readonly blob: Blob
}): Promise<HistoryItem[]> {
  const db = await open()
  const keys = await keysByAge(db)
  const excess = keys.length - (HISTORY_LIMIT - 1)

  for (const key of keys.slice(0, Math.max(0, excess))) {
    await dropHistory(key)
  }

  const item: HistoryItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    width: input.width,
    height: input.height,
    bytes: input.bytes,
    at: Date.now(),
    thumb: input.thumb
  }

  await run(BLOB_STORE, 'readwrite', (store) => store.put(input.blob, item.id))
  await run(META_STORE, 'readwrite', (store) => store.put(item))
  return listHistory()
}

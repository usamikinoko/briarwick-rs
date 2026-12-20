import { bridge } from '$lib/bridge'

/**
 * 退出前的落盘登记处。
 *
 * 各编辑器把自己的「把攒着的改动写掉」交到这里，关闭窗口时统一跑一遍。
 * 不再需要谁去猜谁有脏数据：没有改动的任务自己就会立刻返回。
 */
type FlushTask = () => unknown

const tasks = new Map<number, FlushTask>()
let nextId = 0

/** 返回注销函数，随组件卸载一起调用。 */
export function registerFlush(task: FlushTask): () => void {
  const id = nextId++
  tasks.set(id, task)
  return () => {
    tasks.delete(id)
  }
}

/** 等所有任务都落定；单个任务失败不影响其他人，也不阻止关窗。 */
async function flushAll(): Promise<void> {
  await Promise.allSettled([...tasks.values()].map((task) => task()))
}

export function bindFlushRequests(): () => void {
  return bridge.window.onFlushRequest(() => {
    void flushAll().finally(() => bridge.window.flushComplete())
  })
}

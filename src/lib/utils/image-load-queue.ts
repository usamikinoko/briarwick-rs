const MAX_CONCURRENT = 4
const MIN_DELAY = 30
const MAX_DELAY = 270

interface LoadJob {
  start: (release: () => void) => void
  cancelled: boolean
}

let active = 0
let pending: LoadJob[] = []
let pumpTimer: ReturnType<typeof setTimeout> | null = null

function schedulePump(delay = 45): void {
  if (pumpTimer !== null || active >= MAX_CONCURRENT || pending.length === 0) return
  pumpTimer = setTimeout(() => {
    pumpTimer = null
    pump()
  }, delay)
}

function pump(): void {
  while (active < MAX_CONCURRENT && pending.length > 0) {
    const index = Math.floor(Math.random() * pending.length)
    const [job] = pending.splice(index, 1)
    if (!job || job.cancelled) continue
    active += 1
    let released = false
    const release = (): void => {
      if (released) return
      released = true
      active = Math.max(0, active - 1)
      schedulePump(16)
    }
    job.start(release)
  }
}

export function scheduleImageLoad(start: (release: () => void) => void): () => void {
  const job: LoadJob = { start, cancelled: false }
  const timer = setTimeout(() => {
    if (job.cancelled) return
    pending.push(job)
    schedulePump()
  }, MIN_DELAY + Math.random() * (MAX_DELAY - MIN_DELAY))
  return () => {
    job.cancelled = true
    clearTimeout(timer)
    const index = pending.indexOf(job)
    if (index >= 0) pending.splice(index, 1)
  }
}

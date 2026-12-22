const INTERVAL_MS = 125
const MAX_CONCURRENT = 8

interface LoadJob {
  start: (release: () => void) => void
  cancelled: boolean
}

let active = 0
let pending: LoadJob[] = []
let pumpTimer: ReturnType<typeof setTimeout> | null = null
let lastStart = 0

function schedulePump(): void {
  if (pumpTimer !== null || active >= MAX_CONCURRENT || pending.length === 0) return
  const delay = lastStart === 0 ? 0 : Math.max(0, INTERVAL_MS - (performance.now() - lastStart))
  pumpTimer = setTimeout(() => {
    pumpTimer = null
    pump()
  }, delay)
}

function pump(): void {
  if (active >= MAX_CONCURRENT) return
  while (pending.length > 0 && pending[0]?.cancelled) pending.shift()
  const job = pending.shift()
  if (!job) return

  active += 1
  lastStart = performance.now()
  let released = false
  const release = (): void => {
    if (released) return
    released = true
    active = Math.max(0, active - 1)
    schedulePump()
  }
  job.start(release)
  schedulePump()
}

export function scheduleImageLoad(start: (release: () => void) => void): () => void {
  const job: LoadJob = { start, cancelled: false }
  pending.push(job)
  schedulePump()
  return () => {
    job.cancelled = true
    const index = pending.indexOf(job)
    if (index >= 0) pending.splice(index, 1)
  }
}

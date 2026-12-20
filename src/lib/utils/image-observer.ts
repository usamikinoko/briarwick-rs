type RangeListener = (near: boolean) => void

const listeners = new WeakMap<Element, RangeListener>()
let observer: IntersectionObserver | null = null

function sharedObserver(): IntersectionObserver {
  if (observer) return observer
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const notify = listeners.get(entry.target)
        if (notify) notify(entry.isIntersecting)
      }
    },
    { rootMargin: '480px 0px', threshold: 0 }
  )
  return observer
}

export function observeRange(element: Element, onChange: RangeListener): () => void {
  const io = sharedObserver()
  listeners.set(element, onChange)
  io.observe(element)
  return () => {
    listeners.delete(element)
    io.unobserve(element)
  }
}

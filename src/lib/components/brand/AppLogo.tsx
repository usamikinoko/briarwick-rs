import { createUniqueId } from 'solid-js'
import { cn } from '$lib/utils/cn'

export function AppLogo(props: { class?: string }) {
  const uid = createUniqueId()
  return (
    <span class={cn('brand-mark', props.class ?? 'size-[18px]')} aria-hidden="true">
      <svg viewBox="0 0 64 64" class="size-full">
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#2c3157" />
            <stop offset="1" stop-color="#12121f" />
          </linearGradient>
          <linearGradient id={`${uid}-p1`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#9e1024" />
            <stop offset="1" stop-color="#c2182c" />
          </linearGradient>
          <linearGradient id={`${uid}-p2`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#c2182c" />
            <stop offset="1" stop-color="#e8394a" />
          </linearGradient>
          <linearGradient id={`${uid}-p3`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#e8394a" />
            <stop offset="1" stop-color="#ff6470" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="15" fill={`url(#${uid}-bg)`} />
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <path
            d="M-7 -2 C-11 -7 -11.5 -15 -5 -19.5 C-2 -21.5 2 -21.5 5 -19.5 C11.5 -15 11 -7 7 -2 C4 1.5 -4 1.5 -7 -2 Z"
            transform={`translate(32 34) rotate(${angle}) scale(1)`}
            fill={`url(#${uid}-p1)`}
          />
        ))}
        {[36, 108, 180, 252, 324].map((angle) => (
          <path
            d="M-7 -2 C-11 -7 -11.5 -15 -5 -19.5 C-2 -21.5 2 -21.5 5 -19.5 C11.5 -15 11 -7 7 -2 C4 1.5 -4 1.5 -7 -2 Z"
            transform={`translate(32 34) rotate(${angle}) scale(0.74)`}
            fill={`url(#${uid}-p2)`}
          />
        ))}
        {[72, 144, 216, 288, 360].map((angle) => (
          <path
            d="M-7 -2 C-11 -7 -11.5 -15 -5 -19.5 C-2 -21.5 2 -21.5 5 -19.5 C11.5 -15 11 -7 7 -2 C4 1.5 -4 1.5 -7 -2 Z"
            transform={`translate(32 34) rotate(${angle}) scale(0.52)`}
            fill={`url(#${uid}-p3)`}
          />
        ))}
        <circle cx="32" cy="34" r="7" fill="#8f0d21" />
        {[36, 108, 180, 252, 324].map((angle) => (
          <path
            d="M-7 -2 C-11 -7 -11.5 -15 -5 -19.5 C-2 -21.5 2 -21.5 5 -19.5 C11.5 -15 11 -7 7 -2 C4 1.5 -4 1.5 -7 -2 Z"
            transform={`translate(32 34) rotate(${angle}) scale(0.38)`}
            fill={`url(#${uid}-p2)`}
          />
        ))}
        <circle cx="30.8" cy="32.2" r="2.4" fill="#ff6470" />
      </svg>
    </span>
  )
}

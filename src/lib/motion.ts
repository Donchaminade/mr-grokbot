import { useEffect, useRef, useState, useCallback } from 'react'

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useReducedMotion() {
  const [r, setR] = useState(reducedMotion)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setR(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return r
}

const GLYPHS = '!<>-_\\/[]{}=+*^?#0123456789abcdef'

/** Brouille un texte puis le résout caractère par caractère (effet « décryptage »). */
export function scrambleTo(
  target: string,
  onFrame: (s: string) => void,
  opts: { duration?: number; delay?: number } = {},
) {
  const duration = opts.duration ?? 700
  const delay = opts.delay ?? 0
  let raf = 0
  let t0 = 0
  const tick = (now: number) => {
    if (!t0) t0 = now
    const p = Math.min(1, (now - t0) / duration)
    let out = ''
    for (let i = 0; i < target.length; i++) {
      const ch = target[i]
      if (ch === ' ' || ch === '\n') { out += ch; continue }
      const threshold = i / target.length
      out += p > threshold + 0.15 || p === 1 ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]
    }
    onFrame(out)
    if (p < 1) raf = requestAnimationFrame(tick)
  }
  const timer = setTimeout(() => { raf = requestAnimationFrame(tick) }, delay)
  return () => { clearTimeout(timer); cancelAnimationFrame(raf) }
}

/** Hook : renvoie un texte qui se « décrypte » quand `active` devient vrai. */
export function useScramble(text: string, active: boolean, opts: { duration?: number; delay?: number } = {}) {
  const reduced = useReducedMotion()
  const [out, setOut] = useState(text)
  const started = useRef(false)
  useEffect(() => {
    if (reduced) { setOut(text); return }
    if (!active || started.current) return
    started.current = true
    setOut(text.replace(/[^\s]/g, '·'))
    return scrambleTo(text, setOut, opts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, text, reduced])
  const replay = useCallback(() => { if (!reduced) scrambleTo(text, setOut, { duration: 450 }) }, [text, reduced])
  return [out, replay] as const
}

export function useInView<T extends Element>(rootMargin = '0px 0px -10% 0px') {
  const ref = useRef<T | null>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect() } }, { rootMargin })
    io.observe(el)
    return () => io.disconnect()
  }, [rootMargin])
  return [ref, seen] as const
}

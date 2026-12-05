import { useEffect, useRef } from 'react'
import { SNIPPETS } from '../data/snippets'
import { reducedMotion } from '../lib/motion'

interface Col { head: number; speed: number; snippet: string; idx: number; delay: number }

const BG = '10,12,11'
const TRAIL = '#35f27b'
const HEAD = '#d9ffe7'

/**
 * Pluie de code : chaque colonne « écrit » une ligne de code Grok Bot caractère par caractère en tombant.
 * - canvas 2D, DPR plafonné à 1,5, boucle rAF en pause hors écran / onglet masqué
 * - réagit au pointeur (colonnes accélérées + éclaircies) et à la vitesse de scroll
 * - qualité adaptative : si le temps d'image dépasse ~22 ms, une colonne sur deux est sautée
 * - prefers-reduced-motion : une seule image statique
 */
export default function CodeRain({ className = '', density = 1, dim = 0.62 }: { className?: string; density?: number; dim?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d', { alpha: false })!
    const reduced = reducedMotion()
    let w = 0, h = 0, dpr = 1, fs = 14, cw = 9, cols: Col[] = []
    let raf = 0, running = false, visible = true, last = 0
    let px = -9999, py = -9999
    let scrollV = 0, lastY = window.scrollY, lastT = performance.now()
    let slow = 0, skip = 1

    const pick = () => SNIPPETS[(Math.random() * SNIPPETS.length) | 0]
    const mkCol = (): Col => ({ head: -Math.random() * 40, speed: 7 + Math.random() * 14, snippet: pick() + '   ', idx: 0, delay: Math.random() * 1.2 })

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      w = Math.max(1, Math.floor(r.width)); h = Math.max(1, Math.floor(r.height))
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      fs = w < 640 ? 12 : 14
      ctx.font = `${fs}px "JetBrains Mono Variable", ui-monospace, monospace`
      cw = Math.ceil(ctx.measureText('M').width) + 2
      const n = Math.ceil(w / cw)
      cols = Array.from({ length: n }, (_, i) => cols[i] ?? mkCol())
      ctx.fillStyle = `rgb(${BG})`
      ctx.fillRect(0, 0, w, h)
      if (reduced) paintStatic()
      else prewarm()
    }

    const drawChar = (c: Col, i: number, row: number, head: boolean) => {
      const ch = c.snippet[c.idx % c.snippet.length]
      const x = i * cw
      const y = row * (fs + 4)
      const dx = x - px, dy = y - py
      const near = dx * dx + dy * dy < 150 * 150
      ctx.fillStyle = head ? HEAD : TRAIL
      ctx.globalAlpha = head ? 1 : near ? 0.95 : dim
      ctx.fillText(ch, x, y)
      c.idx++
    }

    // Pré-chauffe : simule quelques secondes pour que le hero soit déjà « vivant » à l'affichage.
    function prewarm() {
      ctx.textBaseline = 'top'
      const rows = Math.ceil(h / (fs + 4))
      for (let step = 0; step < 70; step++) {
        ctx.globalAlpha = 1
        ctx.fillStyle = `rgba(${BG},0.2)`
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i]
          if (step === 0) { c.head = Math.random() * rows * 0.9; c.delay = 0 }
          const prev = Math.floor(c.head)
          c.head += c.speed * 0.07
          const cur = Math.floor(c.head)
          for (let r = prev + 1; r <= cur; r++) if (r >= 0 && r <= rows) drawChar(c, i, r, r === cur)
          if (c.head > rows + 6) Object.assign(c, mkCol(), { head: -2 })
        }
      }
      ctx.globalAlpha = 1
    }

    function paintStatic() {
      ctx.fillStyle = `rgb(${BG})`
      ctx.fillRect(0, 0, w, h)
      const rows = Math.ceil(h / (fs + 4))
      ctx.font = `${fs}px "JetBrains Mono Variable", ui-monospace, monospace`
      ctx.textBaseline = 'top'
      cols.forEach((c, i) => {
        if (i % 2) return
        const start = Math.floor(Math.random() * rows)
        const len = 6 + Math.floor(Math.random() * 14)
        for (let r = 0; r < len; r++) {
          const row = start - r
          if (row < 0 || row >= rows) continue
          ctx.globalAlpha = (1 - r / len) * 0.5
          ctx.fillStyle = TRAIL
          ctx.fillText(c.snippet[(len - r) % c.snippet.length], i * cw, row * (fs + 4))
        }
      })
      ctx.globalAlpha = 1
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible || document.hidden) return
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
      last = now
      // qualité adaptative
      if (dt > 0.022) slow++; else slow = Math.max(0, slow - 1)
      if (slow > 40 && skip < 3) { skip++; slow = 0 }
      // vitesse de scroll
      const sy = window.scrollY
      scrollV = scrollV * 0.9 + (Math.abs(sy - lastY) / Math.max(1, now - lastT)) * 1000 * 0.1
      lastY = sy; lastT = now
      const boost = 1 + Math.min(3, scrollV / 900)

      ctx.globalAlpha = 1
      ctx.fillStyle = `rgba(${BG},${0.09 + (skip - 1) * 0.04})`
      ctx.fillRect(0, 0, w, h)
      ctx.textBaseline = 'top'
      ctx.font = `${fs}px "JetBrains Mono Variable", ui-monospace, monospace`
      const rows = Math.ceil(h / (fs + 4))
      for (let i = 0; i < cols.length; i += skip) {
        const c = cols[i]
        if (c.delay > 0) { c.delay -= dt; continue }
        const dx = i * cw - px
        const near = Math.abs(dx) < 120 ? 2.2 : 1
        const prev = Math.floor(c.head)
        c.head += c.speed * dt * boost * near * density
        const cur = Math.floor(c.head)
        for (let r = prev + 1; r <= cur; r++) if (r >= 0 && r <= rows) drawChar(c, i, r, r === cur)
        if (c.head > rows + 6 + Math.random() * 20) Object.assign(c, mkCol(), { head: -2, delay: Math.random() * 1.5 })
      }
      ctx.globalAlpha = 1
    }

    const onMove = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top }
    const onLeave = () => { px = py = -9999 }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }, { threshold: 0 })
    const ro = new ResizeObserver(resize)
    io.observe(canvas); ro.observe(canvas)
    resize()
    if (!reduced) {
      running = true
      raf = requestAnimationFrame(frame)
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerleave', onLeave)
    }
    return () => {
      if (running) cancelAnimationFrame(raf)
      io.disconnect(); ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
    }
  }, [density, dim])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}

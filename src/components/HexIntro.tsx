import { useEffect, useRef, useState } from 'react'
import { reducedMotion } from '../lib/motion'

/** Intro courte (≈1,4 s) : grille d'hexagones qui se dissout depuis le centre (repère HackHive). Une fois par session. */
export default function HexIntro() {
  const [show, setShow] = useState(() => {
    try { return !reducedMotion() && !sessionStorage.getItem('mg-intro') } catch { return false }
  })
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!show) return
    try { sessionStorage.setItem('mg-intro', '1') } catch { /* ignore */ }
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const w = (canvas.width = window.innerWidth)
    const h = (canvas.height = window.innerHeight)
    const R = w < 640 ? 36 : 62
    const hx = R * 1.5, hy = R * Math.sqrt(3)
    const cells: { x: number; y: number; t: number }[] = []
    for (let c = -1; c * hx < w + R; c++)
      for (let r = -1; r * hy < h + hy; r++) {
        const x = c * hx, y = r * hy + (c % 2 ? hy / 2 : 0)
        const d = Math.hypot(x - w / 2, y - h / 2) / Math.hypot(w / 2, h / 2)
        cells.push({ x, y, t: 0.35 + d * 0.7 + Math.random() * 0.35 })
      }
    const hex = (x: number, y: number, r: number) => {
      ctx.beginPath()
      for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; const px = x + r * Math.cos(a), py = y + r * Math.sin(a); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py) }
      ctx.closePath()
    }
    const t0 = performance.now()
    let raf = 0
    const loop = (now: number) => {
      const t = (now - t0) / 1000
      ctx.clearRect(0, 0, w, h)
      let alive = 0
      for (const c of cells) {
        const p = (t - c.t) / 0.35
        if (p >= 1) continue
        alive++
        const s = p > 0 ? 1 - p : 1
        ctx.fillStyle = '#0a0c0b'
        hex(c.x, c.y, (R + 1) * s); ctx.fill()
        ctx.strokeStyle = p > 0 ? '#35f27b' : '#1b2a21'
        ctx.lineWidth = 1
        hex(c.x, c.y, R * s - 1); ctx.stroke()
      }
      if (alive) raf = requestAnimationFrame(loop)
      else setShow(false)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [show])

  if (!show) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-[300]" aria-hidden="true">
      <canvas ref={ref} className="absolute inset-0" />
    </div>
  )
}

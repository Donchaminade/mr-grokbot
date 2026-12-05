import { useEffect, useRef } from 'react'
import { reducedMotion } from '../lib/motion'

const RAMP = ' .:-=+*#%@'

/**
 * Champ de caractères ASCII fixe, très discret (repère HackHive) : relief animé en bruit de valeur,
 * qui défile en parallaxe avec le scroll et s'éclaircit autour du pointeur. 20 images/s, atlas de glyphes.
 */
export default function AsciiField() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d', { alpha: true })!
    const reduced = reducedMotion()
    const CW = 16, CH = 22
    let w = 0, h = 0, dpr = 1, raf = 0, last = 0
    let px = -999, py = -999
    let atlas: HTMLCanvasElement

    const buildAtlas = () => {
      atlas = document.createElement('canvas')
      atlas.width = CW * dpr * RAMP.length; atlas.height = CH * dpr
      const a = atlas.getContext('2d')!
      a.scale(dpr, dpr)
      a.font = '13px "JetBrains Mono Variable", ui-monospace, monospace'
      a.textBaseline = 'top'
      for (let i = 1; i < RAMP.length; i++) {
        const t = i / (RAMP.length - 1)
        a.fillStyle = `rgba(53,242,123,${0.05 + t * 0.2})`
        a.fillText(RAMP[i], i * CW + 3, 3)
      }
    }
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      w = window.innerWidth; h = window.innerHeight
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr)
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px'
      buildAtlas()
      draw(performance.now())
    }
    const n = (x: number, y: number, t: number) =>
      (Math.sin(x * 0.11 + t * 0.00035) + Math.sin(y * 0.09 - t * 0.0003) + Math.sin((x + y) * 0.05 + t * 0.0002) + Math.sin(Math.hypot(x - 30, y - 20) * 0.12 - t * 0.0004)) / 4

    function draw(t: number) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const cols = Math.ceil(w / CW), rows = Math.ceil(h / CH)
      const off = window.scrollY * 0.12
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let v = (n(c, r + off / CH, t) + 1) / 2
          const dx = c * CW - px, dy = r * CH - py
          const d2 = dx * dx + dy * dy
          if (d2 < 24000) v += (1 - d2 / 24000) * 0.45
          const i = Math.min(RAMP.length - 1, Math.floor(v * v * RAMP.length * 1.15))
          if (i < 1) continue
          ctx.drawImage(atlas, i * CW * dpr, 0, CW * dpr, CH * dpr, c * CW * dpr, r * CH * dpr, CW * dpr, CH * dpr)
        }
      }
    }
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden || now - last < 50) return
      last = now
      draw(now)
    }
    const onMove = (e: PointerEvent) => { px = e.clientX; py = e.clientY }
    resize()
    window.addEventListener('resize', resize)
    document.fonts?.ready.then(() => { buildAtlas(); draw(performance.now()) })
    if (!reduced) { raf = requestAnimationFrame(loop); window.addEventListener('pointermove', onMove, { passive: true }) }
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove) }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0" />
}

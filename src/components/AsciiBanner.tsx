import { useEffect, useRef } from 'react'
import { useInView, reducedMotion } from '../lib/motion'

const NOISE = '#%&@$*+=<>/\\'

/** Bannière ASCII : le texte est rastérisé hors écran puis converti en caractères, avec révélation brouillée. */
export default function AsciiBanner({ text, cols = 64, className = '', maxPx = 20 }: { text: string; cols?: number; className?: string; maxPx?: number }) {
  const [wrap, seen] = useInView<HTMLDivElement>('0px 0px -10% 0px')
  const pre = useRef<HTMLPreElement>(null)
  const grid = useRef<string[][]>([])

  useEffect(() => {
    let cancelled = false
    const build = async () => {
      await document.fonts?.ready
      if (cancelled) return
      const fontPx = 120
      const c = document.createElement('canvas')
      const ctx = c.getContext('2d')!
      ctx.font = `700 ${fontPx}px "Space Grotesk Variable", sans-serif`
      const tw = Math.ceil(ctx.measureText(text).width)
      c.width = tw + 20; c.height = Math.round(fontPx * 1.25 * 1.7)
      ctx.setTransform(1, 0, 0, 1.7, 0, 0)
      ctx.font = `700 ${fontPx}px "Space Grotesk Variable", sans-serif`
      ctx.textBaseline = 'top'; ctx.fillStyle = '#fff'; ctx.fillText(text, 10, 8)
      const cellW = c.width / cols
      const cellH = cellW * 2.0 // cellules ASCII ≈ 1:2
      const rows = Math.ceil(c.height / cellH)
      const data = ctx.getImageData(0, 0, c.width, c.height).data
      const g: string[][] = []
      for (let r = 0; r < rows; r++) {
        const row: string[] = []
        for (let k = 0; k < cols; k++) {
          let sum = 0, cnt = 0
          for (let y = Math.floor(r * cellH); y < Math.min(c.height, (r + 1) * cellH); y += 3)
            for (let x = Math.floor(k * cellW); x < Math.min(c.width, (k + 1) * cellW); x += 3) { sum += data[(y * c.width + x) * 4 + 3]; cnt++ }
          const v = cnt ? sum / cnt / 255 : 0
          row.push(v > 0.55 ? '#' : v > 0.3 ? '+' : v > 0.12 ? ':' : ' ')
        }
        g.push(row)
      }
      while (g.length && g[0].every((x) => x === ' ')) g.shift()
      while (g.length && g[g.length - 1].every((x) => x === ' ')) g.pop()
      grid.current = g
      paint(1)
    }
    const paint = (p: number) => {
      if (!pre.current) return
      pre.current.textContent = grid.current
        .map((row) => row.map((ch, k) => (k / cols < p ? ch : ch === ' ' ? ' ' : Math.random() < 0.5 ? NOISE[(Math.random() * NOISE.length) | 0] : ' ')).join(''))
        .join('\n')
    }
    build().then(() => {
      if (cancelled || !seen) return
      if (reducedMotion()) { paint(1); return }
      const t0 = performance.now()
      const loop = (now: number) => {
        const p = Math.min(1, (now - t0) / 1400)
        paint(p)
        if (p < 1 && !cancelled) requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
    })
    return () => { cancelled = true }
  }, [text, cols, seen])

  return (
    <div ref={wrap} className={className}>
      <pre ref={pre} aria-hidden="true" className="mono m-0 overflow-hidden whitespace-pre leading-[1.05] text-(--color-green)" style={{ fontSize: `min(${maxPx}px, calc((100vw - 48px) / ${(cols * 0.62).toFixed(1)}))` }} />
      <span className="sr-only">{text}</span>
    </div>
  )
}

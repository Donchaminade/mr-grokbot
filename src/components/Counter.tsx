import { useEffect, useState } from 'react'
import { useInView, reducedMotion } from '../lib/motion'

/** Compteur à chiffres mécaniques : les chiffres défilent puis se fixent (repère HackHive). */
export default function Counter({ value, label }: { value: number; label: string }) {
  const [ref, seen] = useInView<HTMLDivElement>()
  const [txt, setTxt] = useState(String(value))
  useEffect(() => {
    if (!seen || reducedMotion()) return
    const t0 = performance.now()
    let raf = 0
    const str = String(value)
    const loop = (now: number) => {
      const p = Math.min(1, (now - t0) / 1100)
      setTxt(str.split('').map((ch, i) => (p > 0.35 + i * 0.25 ? ch : String((Math.random() * 10) | 0))).join(''))
      if (p < 1) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [seen, value])
  return (
    <div ref={ref} className="brackets p-5">
      <p className="font-display text-7xl font-bold leading-none text-(--color-green) tabular-nums"><span className="sr-only">{value}</span><span aria-hidden="true">{txt}</span></p>
      <p className="mono mt-3 text-[12px] uppercase tracking-[0.12em] text-(--color-muted)">{label}</p>
      <span className="br-b" />
    </div>
  )
}

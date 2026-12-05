import { useEffect, useRef, useState } from 'react'
import { TERMINAL_LINES } from '../data/snippets'
import { reducedMotion } from '../lib/motion'

/** Terminal illustratif : les lignes s'écrivent puis défilent vers le haut en boucle (lignes de code vertes). */
export default function Terminal() {
  const [lines, setLines] = useState<{ kind: string; text: string }[]>(() => (reducedMotion() ? TERMINAL_LINES.slice(0, 9) : []))
  const [typing, setTyping] = useState('')
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (reducedMotion()) return
    let cancelled = false
    let i = 0
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
    ;(async () => {
      await sleep(900)
      while (!cancelled) {
        const l = TERMINAL_LINES[i % TERMINAL_LINES.length]
        if (l.kind === 'cmd') {
          for (let k = 1; k <= l.text.length && !cancelled; k++) { setTyping(l.text.slice(0, k)); await sleep(26 + Math.random() * 30) }
          setTyping('')
          await sleep(180)
        } else await sleep(260)
        if (cancelled) break
        setLines((p) => [...p.slice(-9), l])
        i++
        await sleep(l.kind === 'ok' ? 900 : 120)
      }
    })()
    return () => { cancelled = true }
  }, [])

  const color = (k: string) => (k === 'cmd' ? 'text-(--color-ink)' : k === 'ok' ? 'text-(--color-green)' : 'text-(--color-muted)')

  return (
    <figure className="brackets m-0" aria-label="Exemple illustratif de session de terminal">
      <div className="overflow-hidden rounded-xl border border-(--color-line) bg-(--color-surface)">
        <div className="flex items-center gap-2 border-b border-(--color-line) px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff6b6b]" /><span className="h-2.5 w-2.5 rounded-full bg-[#f9c74f]" /><span className="h-2.5 w-2.5 rounded-full bg-(--color-green)" />
          <figcaption className="mono ml-3 text-[11px] uppercase tracking-[0.14em] text-(--color-muted)">Exemple illustratif</figcaption>
        </div>
        <div ref={box} className="mono h-[300px] overflow-hidden px-4 py-4 text-[13px] leading-[1.75]">
          {lines.map((l, i) => (
            <div key={`${i}-${l.text}`} className={color(l.kind)}>
              {l.kind === 'cmd' && <span className="text-(--color-green)">$ </span>}
              {l.text}
            </div>
          ))}
          <div className="text-(--color-ink)"><span className="text-(--color-green)">$ </span>{typing}<span className="caret" /></div>
        </div>
      </div>
      <span className="br-b" />
    </figure>
  )
}

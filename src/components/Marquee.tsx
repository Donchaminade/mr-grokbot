import { SNIPPETS } from '../data/snippets'

/** Bandeau de lignes de code défilantes (CSS pur, transform uniquement → 60 fps). */
export default function Marquee({ reverse = false, offset = 0 }: { reverse?: boolean; offset?: number }) {
  const items = [...SNIPPETS.slice(offset), ...SNIPPETS.slice(0, offset)]
  const row = (key: string) => (
    <div key={key} className="flex shrink-0 items-center" aria-hidden="true">
      {items.map((s, i) => (
        <span key={i} className="mono flex items-center gap-8 whitespace-nowrap px-4 text-[13px] text-(--color-green)">
          {s}
          <span className="text-(--color-green-dim)">/</span>
        </span>
      ))}
    </div>
  )
  return (
    <div className="overflow-hidden border-y border-(--color-line) bg-(--color-bg) py-3" role="presentation">
      <div className={`marquee-track ${reverse ? 'rev' : ''}`}>{[row('a'), row('b')]}</div>
    </div>
  )
}

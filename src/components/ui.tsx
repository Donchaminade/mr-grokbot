import { useRef, type ReactNode, type ElementType, type CSSProperties } from 'react'
import { motion, useMotionValue, useSpring, useReducedMotion as useRM } from 'motion/react'
import type { IconName } from '../data/capabilities'
import { useInView, useScramble } from '../lib/motion'

export const GrokIcon = ({ name, size = 56, className = '', style }: { name: IconName | 'wordmark' | 'logo-centre'; size?: number; className?: string; style?: CSSProperties }) => (
  <img src={`/icons/${name}.svg`} width={size} height={size} alt="" aria-hidden="true" decoding="async" draggable={false} className={className} style={style} />
)

/** Apparition au scroll : opacité + translation, une seule fois. Réduit à un fondu si prefers-reduced-motion. */
export function Reveal({ children, delay = 0, y = 28, className = '', as = 'div' }: { children: ReactNode; delay?: number; y?: number; className?: string; as?: 'div' | 'li' | 'section' | 'article' }) {
  const rm = useRM()
  const M = motion[as] as typeof motion.div
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: rm ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </M>
  )
}

/**
 * Texte qui se « décrypte » quand il entre dans l'écran.
 * Le texte final est toujours présent dans le DOM (réserve la place, lu par les lecteurs d'écran et les robots) :
 * la couche brouillée est superposée en absolu, donc aucun décalage de mise en page.
 */
export function Scramble({ text, as: Tag = 'span', className = '', delay = 0, block = false }: { text: string; as?: ElementType; className?: string; delay?: number; block?: boolean }) {
  const [ref, seen] = useInView<HTMLElement>('0px 0px -5% 0px')
  const [out] = useScramble(text, seen, { delay, duration: 800 })
  return (
    <Tag ref={ref} className={`relative ${block ? 'block' : 'inline-block'} ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="invisible">{text}</span>
      <span aria-hidden="true" className="absolute inset-0">{out}</span>
    </Tag>
  )
}

/** Lien/bouton magnétique : suit légèrement le pointeur. */
export function Magnetic({ children, strength = 0.25 }: { children: ReactNode; strength?: number }) {
  const rm = useRM()
  const ref = useRef<HTMLSpanElement>(null)
  const x = useMotionValue(0), y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 220, damping: 18, mass: 0.4 }), sy = useSpring(y, { stiffness: 220, damping: 18, mass: 0.4 })
  return (
    <motion.span
      ref={ref}
      style={{ x: sx, y: sy, display: 'inline-block' }}
      onPointerMove={(e) => {
        if (rm || e.pointerType === 'touch') return
        const r = ref.current!.getBoundingClientRect()
        x.set((e.clientX - (r.left + r.width / 2)) * strength)
        y.set((e.clientY - (r.top + r.height / 2)) * strength)
      }}
      onPointerLeave={() => { x.set(0); y.set(0) }}
    >
      {children}
    </motion.span>
  )
}

export function SectionTitle({ eyebrow, title, intro, className = '', paper = false, id }: { id?: string; eyebrow: string; title: string; intro?: string; className?: string; paper?: boolean }) {
  return (
    <div className={className}>
      <p className="eyebrow"><Scramble text={`// ${eyebrow}`} /></p>
      <h2 id={id} className="mt-4 text-[clamp(2.1rem,5vw,3.6rem)]">{title}</h2>
      {intro && <p className={`mt-5 max-w-2xl text-[1.05rem] ${paper ? 'text-(--color-paper-muted)' : 'text-(--color-muted)'}`}>{intro}</p>}
    </div>
  )
}

export const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
)

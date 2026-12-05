import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform, useMotionValue, useSpring, useMotionValueEvent, type MotionValue } from 'motion/react'
import CodeRain from '../components/CodeRain'
import Marquee from '../components/Marquee'
import Terminal from '../components/Terminal'
import Counter from '../components/Counter'
import AsciiBanner from '../components/AsciiBanner'
import { AstuceCard, FormationRow } from '../components/cards'
import { GrokIcon, Reveal, Scramble, SectionTitle, ArrowIcon, Magnetic } from '../components/ui'
import { CAPABILITIES } from '../data/capabilities'
import { useAstuces, useFormations } from '../lib/content'
import NewsletterBlock from '../components/NewsletterBlock'
import { FAQ } from '../data/faq'
import { useHead } from '../lib/seo'
import { organizationLd, faqLd } from '../lib/schema'
import { EXAMPLE_NOTICE } from '../data/site'
import { useReducedMotion } from '../lib/motion'

function GlitchFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <filter id="rgb-split" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
        <feOffset id="split-r" in="r" dx="0" dy="0" result="ro" />
        <feOffset id="split-b" in="b" dx="0" dy="0" result="bo" />
        <feBlend in="ro" in2="g" mode="screen" result="rg" />
        <feBlend in="rg" in2="bo" mode="screen" />
      </filter>
    </svg>
  )
}

const FLOATERS: { icon: 'cube_magenta' | 'drop_violette' | 'drop_bleue' | 'teal' | 'orange' | 'pink'; cls: string; size: number; depth: number }[] = [
  { icon: 'orange', cls: 'left-[-2%] top-[-14%]', size: 64, depth: 26 },
  { icon: 'drop_bleue', cls: 'right-[2%] top-[-16%]', size: 56, depth: -34 },
  { icon: 'cube_magenta', cls: 'right-[-5%] bottom-[-14%]', size: 74, depth: 42 },
  { icon: 'teal', cls: 'left-[4%] bottom-[-16%]', size: 58, depth: -22 },
]

type FloaterSpec = (typeof FLOATERS)[number]
function Floater({ f, i, mx, my, rm }: { f: FloaterSpec; i: number; mx: MotionValue<number>; my: MotionValue<number>; rm: boolean }) {
  const x = useTransform(mx, (v) => v * f.depth * 2)
  const y = useTransform(my, (v) => v * f.depth * 2)
  return (
    <motion.div aria-hidden="true" className={`absolute z-10 hidden sm:block ${f.cls}`} style={{ x, y }}>
      <motion.div
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0, y: rm ? 0 : [0, -8, 0] }}
        transition={{ scale: { delay: 1 + i * 0.12, type: 'spring' }, rotate: { delay: 1 + i * 0.12 }, y: { duration: 5 + i, repeat: Infinity, ease: 'easeInOut' } }}
      >
        <GrokIcon name={f.icon} size={f.size} />
      </motion.div>
    </motion.div>
  )
}

export default function Home() {
  useHead({
    title: 'Mr Grokbot',
    description: 'Astuces et formations pour utiliser Grok Bot : routines, mail, agenda, Drive, Notion, Slack. Inscrivez-vous en ligne.',
    path: '/',
    jsonLd: [organizationLd(), faqLd()],
  })
  const rm = useReducedMotion()
  const hero = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [0, rm ? 0 : 120])
  const op = useTransform(scrollYProgress, [0, 0.9], [1, rm ? 1 : 0.15])
  const scan = useTransform(scrollYProgress, [0, 0.5], [0, rm ? 0 : 1])
  const content = useRef<HTMLDivElement>(null)
  // Glitch RGB au scroll : le filtre n'est actif que pendant la sortie du hero (économie de rendu).
  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    const el = content.current
    if (!el || rm) return
    const active = p > 0.05 && p < 0.9
    const amp = Math.sin(Math.min(1, Math.max(0, (p - 0.05) / 0.85)) * Math.PI) * 14
    document.getElementById('split-r')?.setAttribute('dx', String(-amp))
    document.getElementById('split-b')?.setAttribute('dx', String(amp))
    el.style.filter = active ? 'url(#rgb-split)' : 'none'
  })

  const mx = useMotionValue(0), my = useMotionValue(0)
  const smx = useSpring(mx, { stiffness: 60, damping: 18 }), smy = useSpring(my, { stiffness: 60, damping: 18 })

  const { data: astuces, fromApi } = useAstuces()
  const { data: formations } = useFormations()
  const featured = (astuces.some((a) => a.featured) ? astuces.filter((a) => a.featured) : astuces).slice(0, 4)
  const upcoming = formations.filter((f) => new Date(f.endISO).getTime() > Date.now()).slice(0, 4)

  return (
    <>
      <GlitchFilter />
      <section
        ref={hero}
        className="relative isolate flex min-h-[calc(100svh-4rem)] items-center overflow-hidden bg-(--color-bg)"
        onPointerMove={(e) => { if (rm) return; mx.set(e.clientX / window.innerWidth - 0.5); my.set(e.clientY / window.innerHeight - 0.5) }}
      >
        <CodeRain className="absolute inset-0 -z-10 h-full w-full" />
        <motion.div aria-hidden="true" style={{ opacity: scan }} className="scanlines pointer-events-none absolute inset-0 z-20" />
        <motion.div ref={content} style={{ y, opacity: op }} className="container-x relative z-10 grid items-center gap-12 py-16 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="eyebrow">
              <Scramble text="// astuces et formations Grok Bot" delay={400} />
            </motion.p>
            <h1 className="mt-5 text-[clamp(2.9rem,8vw,6.2rem)] leading-[0.95]">
              <Scramble text="Grok Bot," delay={500} block />
              <Scramble text="mode d’emploi." delay={850} block className="text-(--color-green)" />
            </h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 0.7 }} className="mt-7 max-w-xl text-[1.12rem] text-(--color-ink)">
              Des astuces concrètes et des formations pour automatiser votre travail : mail, agenda, Drive, Notion, Slack et routines.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4, duration: 0.7 }} className="mt-9 flex flex-wrap gap-4">
              <Magnetic><Link to="/formations" className="btn btn-primary">Voir les formations <ArrowIcon /></Link></Magnetic>
              <Magnetic><Link to="/astuces" className="btn btn-ghost">Lire les astuces</Link></Magnetic>
            </motion.div>
            <p className="mono mt-8 max-w-md text-[12px] leading-relaxed text-(--color-muted)">Par Mr Grokbot · en ligne et à Lomé · {EXAMPLE_NOTICE.split(' : ')[0].toLowerCase()}</p>
          </div>
          <div className="relative mx-auto w-full max-w-[560px] px-2 sm:px-6">
            {FLOATERS.map((f, i) => <Floater key={f.icon} f={f} i={i} mx={smx} my={smy} rm={!!rm} />)}
            <Terminal />
          </div>
        </motion.div>
      </section>

      <Marquee />

      <section className="relative py-24 md:py-32" aria-labelledby="capacites">
        <div className="container-x">
          <SectionTitle id="capacites" eyebrow="ce que fait grok bot" title="Un assistant branché sur vos outils." intro="Chaque outil se pilote par une demande claire. Voici ce que les astuces et les formations vous apprennent à faire." />
          <ul className="m-0 mt-14 grid list-none gap-7 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((c, i) => (
              <Reveal as="li" key={c.id} delay={(i % 4) * 0.07}>
                <motion.div whileHover={{ y: -8 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} className="brackets group h-full">
                  <div className="flex h-full flex-col rounded-xl bg-(--color-paper) p-6 text-(--color-paper-ink)">
                    <div className="flex h-16 items-end"><GrokIcon name={c.icon} size={64} className="max-h-16 w-auto transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110" /></div>
                    <h3 className="mt-6 text-[1.7rem]">{c.label}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-(--color-paper-muted)">{c.text}</p>
                    <p className="mono mt-auto pt-6 text-[12px] leading-relaxed text-[#0b6b35]"><span aria-hidden="true">&gt; </span>{c.prompt}</p>
                  </div>
                  <span className="br-b" />
                </motion.div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="relative border-y border-(--color-line) bg-(--color-bg) py-16" aria-label="La plateforme en un coup d’œil">
        <div className="container-x grid gap-8 sm:grid-cols-3">
          <Counter value={astuces.length} label={fromApi ? 'astuces publiées' : 'astuces d’exemple'} />
          <Counter value={formations.length} label={fromApi ? 'formations programmées' : 'formations d’exemple'} />
          <Counter value={CAPABILITIES.length} label="outils couverts" />
        </div>
      </section>

      <section className="on-paper relative bg-(--color-paper) py-24 text-(--color-paper-ink) md:py-32" aria-labelledby="a-la-une">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionTitle id="a-la-une" paper eyebrow="astuces à la une" title="À lire en cinq minutes." intro="Des méthodes simples, avec la consigne exacte à copier. Contenu d’exemple." />
            <Link to="/astuces" className="btn btn-dark">Toutes les astuces <ArrowIcon /></Link>
          </div>
          <ul className="m-0 mt-14 grid list-none gap-8 p-0 sm:grid-cols-2 xl:grid-cols-4">
            {featured.map((a, i) => (
              <Reveal as="li" key={a.slug} delay={i * 0.08}><AstuceCard a={a} tilt={[-1.6, 1.2, -0.8, 1.6][i % 4]} /></Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="relative py-24 md:py-32" aria-labelledby="formations-a-venir">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionTitle id="formations-a-venir" eyebrow="formations à venir" title="Apprendre en pratiquant." intro="En ligne ou en présentiel à Lomé. Dates, lieux et places sont des exemples pour cette maquette." />
            <Link to="/formations" className="btn btn-ghost">Toutes les formations <ArrowIcon /></Link>
          </div>
          <div className="mt-12 border-t border-(--color-line)">
            {(upcoming.length ? upcoming : formations.slice(0, 4)).map((f, i) => <Reveal key={f.slug} delay={i * 0.06} y={18}><FormationRow f={f} /></Reveal>)}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden border-t border-(--color-line) bg-(--color-bg) py-24 md:py-32" aria-labelledby="cta">
        <div className="container-x text-center">
          <AsciiBanner text="MR GROKBOT" cols={88} maxPx={14} className="mx-auto" />
          <h2 id="cta" className="mx-auto mt-10 max-w-3xl text-[clamp(2rem,5vw,3.4rem)]">Prêt à gagner du temps avec Grok Bot ?</h2>
          <p className="mx-auto mt-5 max-w-xl text-(--color-muted)">Choisissez une formation, inscrivez-vous en une minute et retrouvez votre inscription dans votre espace.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <Magnetic><Link to="/formations" className="btn btn-primary">M’inscrire à une formation <ArrowIcon /></Link></Magnetic>
            <Magnetic><Link to="/a-propos#contact" className="btn btn-ghost">Nous écrire</Link></Magnetic>
          </div>
        </div>
      </section>

      <section className="relative border-t border-(--color-line) bg-(--color-bg) py-20" aria-labelledby="faq-home">
        <div className="container-x grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionTitle id="faq-home" eyebrow="faq" title="Questions fréquentes" />
          <div>
            {FAQ.slice(0, 4).map((x) => (
              <details key={x.q} className="group border-b border-(--color-line) py-5">
                <summary className="font-display flex cursor-pointer list-none items-center justify-between gap-6 text-xl font-semibold [&::-webkit-details-marker]:hidden">
                  {x.q}<span className="mono text-(--color-green) transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 max-w-2xl text-(--color-muted)">{x.a}</p>
              </details>
            ))}
            <Link to="/faq" className="mono mt-6 inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.12em] text-(--color-green)">Toute la FAQ <ArrowIcon /></Link>
          </div>
        </div>
      </section>
      <NewsletterBlock />
    </>
  )
}

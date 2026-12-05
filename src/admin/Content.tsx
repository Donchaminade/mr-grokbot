import { useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../lib/api'
import { CATEGORIES } from '../data/astuces'
import { Alert, Check, Field, Select, SubmitButton, TextArea, fieldErrors } from '../components/forms'
import { invalidateContent } from '../lib/content'
import { Badge, ErrorNote, Modal, Panel, Table, fmtDate, statusTone, useResource, PageTitle } from './ui'

const LEVELS = ['Débutant', 'Intermédiaire', 'Avancé']
type Errors = Record<string, string>

function CoverField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const pick = async (file?: File | null) => {
    if (!file) return
    setBusy(true); setErr('')
    const fd = new FormData(); fd.append('file', file)
    try { onChange((await api.upload<{ url: string }>('/admin/uploads', fd)).url) } catch (e) { setErr(fieldErrors(e).fields.file ?? (e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="field">
      <label htmlFor="cover-file">Image de couverture</label>
      {value && <img src={value} alt="" className="mb-3 aspect-video w-full max-w-sm rounded-lg border border-(--color-line) object-cover" />}
      <div className="flex flex-wrap items-center gap-3">
        <input id="cover-file" type="file" accept="image/jpeg,image/png,image/webp" className="input max-w-xs" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
        {value && <button type="button" className="btn btn-ghost !min-h-10" onClick={() => onChange('')}>Retirer</button>}
      </div>
      {busy && <p className="mono mt-2 text-[12px] text-(--color-muted)">Téléversement…</p>}
      {(err || error) && <p className="field-error" role="alert">{err || error}</p>}
      <p className="mt-1.5 text-[13px] text-(--color-muted)">JPEG, PNG ou WebP, 3 Mo maximum. L’image est ré-encodée côté serveur.</p>
    </div>
  )
}

function Row({ children }: { children: ReactNode }) { return <div className="grid gap-5 sm:grid-cols-2">{children}</div> }

/* ---------------- Astuces ---------------- */
interface Step { title: string; text: string }
interface A { id: number; slug: string; title: string; category: string; level: string; minutes: number; summary: string; intro: string; steps: Step[]; prompt: string; pitfall: string; related: string[]; featured: boolean; coverUrl: string | null; status: 'draft' | 'published'; updatedAt: string }
const blankA = { title: '', slug: '', category: 'routines', level: 'Débutant', minutes: 5, summary: '', intro: '', steps: [{ title: '', text: '' }] as Step[], prompt: '', pitfall: '', related: '', featured: false, coverUrl: '', status: 'draft' as 'draft' | 'published', notify: false }

function AstuceForm({ initial, id, onDone }: { initial: typeof blankA; id?: number; onDone: () => void }) {
  const [v, setV] = useState(initial)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof typeof blankA>(k: K, val: (typeof blankA)[K]) => setV((s) => ({ ...s, [k]: val }))
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErrors({}); setError('')
    const body = { ...v, minutes: Number(v.minutes), slug: v.slug.trim() || undefined, coverUrl: v.coverUrl || undefined, related: v.related.split(',').map((s) => s.trim()).filter(Boolean), steps: v.steps.filter((s) => s.title.trim() || s.text.trim()), notify: v.status === 'published' && v.notify }
    try { if (id) await api.put(`/admin/astuces/${id}`, body); else await api.post('/admin/astuces', body); invalidateContent(); onDone() }
    catch (err) { const { fields, message } = fieldErrors(err); setErrors(fields); setError(Object.keys(fields).length ? 'Corrigez les champs signalés.' : message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <Field label="Titre" value={v.title} onChange={(e) => set('title', e.target.value)} error={errors.title} />
      <Row>
        <Field label="Slug (URL)" value={v.slug} onChange={(e) => set('slug', e.target.value)} error={errors.slug} hint="Laisser vide pour le générer." />
        <Select label="Thème" value={v.category} onChange={(e) => set('category', e.target.value)} error={errors.category}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
      </Row>
      <Row>
        <Select label="Niveau" value={v.level} onChange={(e) => set('level', e.target.value)} error={errors.level}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</Select>
        <Field label="Lecture (minutes)" type="number" min={1} max={60} value={v.minutes} onChange={(e) => set('minutes', Number(e.target.value))} error={errors.minutes} />
      </Row>
      <TextArea label="Résumé" rows={2} value={v.summary} onChange={(e) => set('summary', e.target.value)} error={errors.summary} />
      <TextArea label="Introduction" rows={4} value={v.intro} onChange={(e) => set('intro', e.target.value)} error={errors.intro} />
      <fieldset className="grid gap-4 border-0 p-0">
        <legend className="mb-2 text-[15px] font-medium">Étapes</legend>
        {v.steps.map((s, i) => (
          <div key={i} className="grid gap-3 rounded-lg border border-(--color-line) bg-(--color-bg) p-4">
            <Field label={`Étape ${i + 1} : titre`} value={s.title} onChange={(e) => set('steps', v.steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <TextArea label="Texte" rows={2} value={s.text} onChange={(e) => set('steps', v.steps.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
            {v.steps.length > 1 && <button type="button" className="btn btn-ghost !min-h-9 w-fit text-[13px]" onClick={() => set('steps', v.steps.filter((_, j) => j !== i))}>Supprimer l’étape</button>}
          </div>
        ))}
        {errors.steps && <p className="field-error" role="alert">{errors.steps}</p>}
        {v.steps.length < 12 && <button type="button" className="btn btn-ghost w-fit" onClick={() => set('steps', [...v.steps, { title: '', text: '' }])}>Ajouter une étape</button>}
      </fieldset>
      <TextArea label="Consigne à copier (facultatif)" rows={3} value={v.prompt} onChange={(e) => set('prompt', e.target.value)} error={errors.prompt} />
      <TextArea label="Piège à éviter (facultatif)" rows={2} value={v.pitfall} onChange={(e) => set('pitfall', e.target.value)} error={errors.pitfall} />
      <Field label="Astuces liées (slugs séparés par des virgules)" value={v.related} onChange={(e) => set('related', e.target.value)} error={errors.related} />
      <CoverField value={v.coverUrl} onChange={(u) => set('coverUrl', u)} error={errors.coverUrl} />
      <Check checked={v.featured} onChange={(e) => set('featured', e.target.checked)} label="À la une sur l’accueil" />
      <Select label="Statut" value={v.status} onChange={(e) => set('status', e.target.value as 'draft' | 'published')}><option value="draft">Brouillon</option><option value="published">Publié</option></Select>
      {v.status === 'published' && <Check checked={v.notify} onChange={(e) => set('notify', e.target.checked)} label="Prévenir les abonnés par e-mail à l’enregistrement" />}
      {error && <Alert>{error}</Alert>}
      <SubmitButton busy={busy}>{id ? 'Enregistrer' : 'Créer l’astuce'}</SubmitButton>
    </form>
  )
}

export function AstucesAdmin() {
  const { data, loading, error, reload } = useResource<{ items: A[] }>('/admin/astuces')
  const [edit, setEdit] = useState<{ id?: number; init: typeof blankA } | null>(null)
  const [err, setErr] = useState('')
  const open = async (id: number) => {
    setErr('')
    try {
      const { item } = await api.get<{ item: A }>(`/admin/astuces/${id}`)
      setEdit({ id, init: { ...blankA, ...item, slug: item.slug, coverUrl: item.coverUrl ?? '', related: item.related.join(', '), steps: item.steps.length ? item.steps : blankA.steps, notify: false } })
    } catch (e) { setErr((e as Error).message) }
  }
  const del = async (a: A) => {
    if (!window.confirm(`Supprimer « ${a.title} » ?`)) return
    try { await api.del(`/admin/astuces/${a.id}`); invalidateContent(); reload() } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageTitle title="Astuces" desc="Créez, publiez et mettez en avant les astuces du site." actions={<button type="button" className="btn btn-primary" onClick={() => setEdit({ init: blankA })}>Nouvelle astuce</button>} />
      <ErrorNote message={error || err} />
      <Panel>
        <Table head={['Titre', 'Thème', 'Niveau', 'Statut', 'Modifiée', 'Actions']} loading={loading && !data} empty={data && data.items.length === 0 ? 'Aucune astuce.' : undefined}>
          {(data?.items ?? []).map((a) => (
            <tr key={a.id}>
              <td><p className="m-0 font-medium">{a.title}{a.featured && <span className="mono ml-2 text-[11px] text-(--color-green)">à la une</span>}</p><p className="mono m-0 text-[12px] text-(--color-muted)">/{a.slug}</p></td>
              <td>{CATEGORIES.find((c) => c.id === a.category)?.label ?? a.category}</td>
              <td>{a.level}</td>
              <td><Badge tone={statusTone(a.status)}>{a.status === 'published' ? 'publié' : 'brouillon'}</Badge></td>
              <td className="mono whitespace-nowrap text-[12px]">{fmtDate(a.updatedAt)}</td>
              <td><div className="flex gap-2"><button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px]" onClick={() => void open(a.id)}>Modifier</button><button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px] !text-(--color-danger)" onClick={() => void del(a)}>Supprimer</button></div></td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Modal open={!!edit} title={edit?.id ? 'Modifier l’astuce' : 'Nouvelle astuce'} onClose={() => setEdit(null)} wide>
        {edit && <AstuceForm key={edit.id ?? 'new'} initial={edit.init} id={edit.id} onDone={() => { setEdit(null); reload() }} />}
      </Modal>
    </>
  )
}

/* ---------------- Formations ---------------- */
interface Block { title: string; items: string[] }
interface F { id: number; slug: string; title: string; summary: string; description: string; startISO: string; endISO: string; durationLabel: string; format: 'En ligne' | 'Présentiel'; location: string; level: string; capacity: number; programme: Block[]; prerequis: string[]; objectifs: string[]; coverUrl: string | null; status: 'draft' | 'published'; registrations: number; updatedAt: string }
const blankF = { title: '', slug: '', summary: '', description: '', startISO: '', endISO: '', durationLabel: '2 h', format: 'En ligne' as 'En ligne' | 'Présentiel', location: 'En ligne', level: 'Débutant', capacity: 30, programme: [{ title: '', items: '' }] as { title: string; items: string }[], prerequis: '', objectifs: '', coverUrl: '', status: 'draft' as 'draft' | 'published', notify: false }
// Lomé = UTC+0 : la valeur « datetime-local » est lue comme de l'UTC, sans décalage.
const toLocal = (iso: string) => (iso ? iso.slice(0, 16) : '')
const toIso = (local: string) => (local ? `${local}:00Z` : '')
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)

function FormationForm({ initial, id, onDone }: { initial: typeof blankF; id?: number; onDone: () => void }) {
  const [v, setV] = useState(initial)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof typeof blankF>(k: K, val: (typeof blankF)[K]) => setV((s) => ({ ...s, [k]: val }))
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErrors({}); setError('')
    const body = { ...v, capacity: Number(v.capacity), slug: v.slug.trim() || undefined, coverUrl: v.coverUrl || undefined, startISO: toIso(v.startISO), endISO: toIso(v.endISO), programme: v.programme.filter((b) => b.title.trim()).map((b) => ({ title: b.title.trim(), items: lines(b.items) })), prerequis: lines(v.prerequis), objectifs: lines(v.objectifs), notify: v.status === 'published' && v.notify }
    try { if (id) await api.put(`/admin/formations/${id}`, body); else await api.post('/admin/formations', body); invalidateContent(); onDone() }
    catch (err) { const { fields, message } = fieldErrors(err); setErrors(fields); setError(Object.keys(fields).length ? 'Corrigez les champs signalés.' : message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <Field label="Titre" value={v.title} onChange={(e) => set('title', e.target.value)} error={errors.title} />
      <Field label="Slug (URL)" value={v.slug} onChange={(e) => set('slug', e.target.value)} error={errors.slug} hint="Laisser vide pour le générer." />
      <TextArea label="Résumé" rows={2} value={v.summary} onChange={(e) => set('summary', e.target.value)} error={errors.summary} />
      <TextArea label="Description" rows={4} value={v.description} onChange={(e) => set('description', e.target.value)} error={errors.description} />
      <Row>
        <Field label="Début (heure de Lomé)" type="datetime-local" value={toLocal(v.startISO)} onChange={(e) => set('startISO', e.target.value)} error={errors.startISO} />
        <Field label="Fin (heure de Lomé)" type="datetime-local" value={toLocal(v.endISO)} onChange={(e) => set('endISO', e.target.value)} error={errors.endISO} />
      </Row>
      <Row>
        <Field label="Durée affichée" value={v.durationLabel} onChange={(e) => set('durationLabel', e.target.value)} error={errors.durationLabel} />
        <Field label="Places" type="number" min={1} max={5000} value={v.capacity} onChange={(e) => set('capacity', Number(e.target.value))} error={errors.capacity} />
      </Row>
      <Row>
        <Select label="Format" value={v.format} onChange={(e) => set('format', e.target.value as 'En ligne' | 'Présentiel')} error={errors.format}><option>En ligne</option><option>Présentiel</option></Select>
        <Select label="Niveau" value={v.level} onChange={(e) => set('level', e.target.value)} error={errors.level}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</Select>
      </Row>
      <Field label="Lieu" value={v.location} onChange={(e) => set('location', e.target.value)} error={errors.location} />
      <fieldset className="grid gap-4 border-0 p-0">
        <legend className="mb-2 text-[15px] font-medium">Programme</legend>
        {v.programme.map((b, i) => (
          <div key={i} className="grid gap-3 rounded-lg border border-(--color-line) bg-(--color-bg) p-4">
            <Field label={`Bloc ${i + 1} : titre`} value={b.title} onChange={(e) => set('programme', v.programme.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <TextArea label="Points (un par ligne)" rows={3} value={b.items} onChange={(e) => set('programme', v.programme.map((x, j) => (j === i ? { ...x, items: e.target.value } : x)))} />
            {v.programme.length > 1 && <button type="button" className="btn btn-ghost !min-h-9 w-fit text-[13px]" onClick={() => set('programme', v.programme.filter((_, j) => j !== i))}>Supprimer le bloc</button>}
          </div>
        ))}
        {errors.programme && <p className="field-error" role="alert">{errors.programme}</p>}
        {v.programme.length < 10 && <button type="button" className="btn btn-ghost w-fit" onClick={() => set('programme', [...v.programme, { title: '', items: '' }])}>Ajouter un bloc</button>}
      </fieldset>
      <TextArea label="Objectifs (un par ligne)" rows={3} value={v.objectifs} onChange={(e) => set('objectifs', e.target.value)} error={errors.objectifs} />
      <TextArea label="Prérequis (un par ligne)" rows={3} value={v.prerequis} onChange={(e) => set('prerequis', e.target.value)} error={errors.prerequis} />
      <CoverField value={v.coverUrl} onChange={(u) => set('coverUrl', u)} error={errors.coverUrl} />
      <Select label="Statut" value={v.status} onChange={(e) => set('status', e.target.value as 'draft' | 'published')}><option value="draft">Brouillon</option><option value="published">Publiée</option></Select>
      {v.status === 'published' && <Check checked={v.notify} onChange={(e) => set('notify', e.target.checked)} label="Prévenir les abonnés par e-mail à l’enregistrement" />}
      {error && <Alert>{error}</Alert>}
      <SubmitButton busy={busy}>{id ? 'Enregistrer' : 'Créer la formation'}</SubmitButton>
    </form>
  )
}

export function FormationsAdmin() {
  const { data, loading, error, reload } = useResource<{ items: F[] }>('/admin/formations')
  const [edit, setEdit] = useState<{ id?: number; init: typeof blankF } | null>(null)
  const [err, setErr] = useState('')
  const open = async (id: number) => {
    setErr('')
    try {
      const { item } = await api.get<{ item: F }>(`/admin/formations/${id}`)
      setEdit({ id, init: { ...blankF, ...item, coverUrl: item.coverUrl ?? '', programme: item.programme.length ? item.programme.map((b) => ({ title: b.title, items: b.items.join('\n') })) : blankF.programme, prerequis: item.prerequis.join('\n'), objectifs: item.objectifs.join('\n'), notify: false } })
    } catch (e) { setErr((e as Error).message) }
  }
  const del = async (f: F) => {
    if (!window.confirm(`Supprimer « ${f.title} » et ses ${f.registrations} inscription(s) ?`)) return
    try { await api.del(`/admin/formations/${f.id}`); invalidateContent(); reload() } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageTitle title="Formations" desc="Sessions, places disponibles et programme. Les places sont contrôlées côté serveur." actions={<button type="button" className="btn btn-primary" onClick={() => setEdit({ init: blankF })}>Nouvelle formation</button>} />
      <ErrorNote message={error || err} />
      <Panel>
        <Table head={['Formation', 'Date', 'Places', 'Statut', 'Actions']} loading={loading && !data} empty={data && data.items.length === 0 ? 'Aucune formation.' : undefined}>
          {(data?.items ?? []).map((f) => (
            <tr key={f.id}>
              <td><p className="m-0 font-medium">{f.title}</p><p className="mono m-0 text-[12px] text-(--color-muted)">/{f.slug} · {f.format}</p></td>
              <td className="mono whitespace-nowrap text-[12px]">{fmtDate(f.startISO)}</td>
              <td className="mono">{f.registrations}/{f.capacity}</td>
              <td><Badge tone={statusTone(f.status)}>{f.status === 'published' ? 'publiée' : 'brouillon'}</Badge></td>
              <td><div className="flex gap-2"><button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px]" onClick={() => void open(f.id)}>Modifier</button><button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px] !text-(--color-danger)" onClick={() => void del(f)}>Supprimer</button></div></td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Modal open={!!edit} title={edit?.id ? 'Modifier la formation' : 'Nouvelle formation'} onClose={() => setEdit(null)} wide>
        {edit && <FormationForm key={edit.id ?? 'new'} initial={edit.init} id={edit.id} onDone={() => { setEdit(null); reload() }} />}
      </Modal>
    </>
  )
}

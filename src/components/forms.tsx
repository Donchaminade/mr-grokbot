import { useId, type ReactNode, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from 'react'
import { motion } from 'motion/react'

type Base = { label: string; error?: string; hint?: string; children?: ReactNode }

export function Field({ label, error, hint, ...p }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-e` : hint ? `${id}-h` : undefined} {...p} />
      {hint && !error && <p id={`${id}-h`} className="mt-1.5 text-[13px] text-(--color-muted)">{hint}</p>}
      {error && <p id={`${id}-e`} className="field-error" role="alert">{error}</p>}
    </div>
  )
}

export function TextArea({ label, error, hint, ...p }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="input resize-y" aria-invalid={!!error} {...p} />
      {hint && !error && <p className="mt-1.5 text-[13px] text-(--color-muted)">{hint}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  )
}

export function Select({ label, error, children, ...p }: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="input" aria-invalid={!!error} {...p}>{children}</select>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  )
}

export function Check({ label, error, ...p }: { label: ReactNode; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[#35f27b]" {...p} />
        <span>{label}</span>
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  )
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'ok' | 'info'; children: ReactNode }) {
  const c = tone === 'error' ? 'border-(--color-danger) text-(--color-danger)' : tone === 'ok' ? 'border-(--color-green) text-(--color-green)' : 'border-(--color-line) text-(--color-muted)'
  return <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role={tone === 'error' ? 'alert' : 'status'} className={`rounded-lg border bg-(--color-bg) p-3 text-[14px] ${c}`}>{children}</motion.p>
}

export function Spinner({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />
}

export function SubmitButton({ busy, children, className = '' }: { busy: boolean; children: ReactNode; className?: string }) {
  return <button type="submit" disabled={busy} aria-busy={busy} className={`btn btn-primary w-full disabled:cursor-wait disabled:opacity-70 ${className}`}>{busy && <Spinner />}{children}</button>
}

/** Mappe une erreur d'API vers un message de formulaire. */
export function fieldErrors(e: unknown): { fields: Record<string, string>; message: string } {
  const err = e as { fields?: Record<string, string>; message?: string }
  return { fields: err.fields ?? {}, message: err.message ?? 'Une erreur est survenue.' }
}

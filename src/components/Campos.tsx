import { useEffect, useRef, useState } from 'react'
import { MESES } from '../utils/formato'

/*
 * Campos de fecha propios. Los <input type="date"> y "month" del navegador muestran la fecha según el idioma
 * del navegador o de Windows (en inglés: mm/dd/aaaa). Estos siempre muestran dd/mm/aaaa y devuelven AAAA-MM-DD.
 */

const dos = (n: number) => String(n).padStart(2, '0')

/** 'AAAA-MM-DD' → 'dd/mm/aaaa' */
const aTexto = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '')

/** 'dd/mm/aaaa' → 'AAAA-MM-DD', o null si no es una fecha válida. */
function aISO(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto)
  if (!m) return null
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const f = new Date(a, mes - 1, d)
  if (a < 1900 || f.getFullYear() !== a || f.getMonth() !== mes - 1 || f.getDate() !== d) return null
  return `${a}-${dos(mes)}-${dos(d)}`
}

/** Mientras se escribe: agrega las barras solas (10122026 → 10/12/2026). */
function enmascarar(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8)
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/')
}

interface PropsFecha {
  value: string                       // AAAA-MM-DD o ''
  onChange: (iso: string) => void
  disabled?: boolean
  required?: boolean
  autoFocus?: boolean
  max?: string
  min?: string
  'aria-label'?: string
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
}

/** Fecha dd/mm/aaaa: se escribe con o sin barras, o se elige con el calendario. */
export function CampoFecha({ value, onChange, disabled, required, autoFocus, max, min, onKeyDown, ...resto }: PropsFecha) {
  const [texto, setTexto] = useState(aTexto(value))
  const calendario = useRef<HTMLInputElement>(null)

  // Si el valor cambia desde afuera (o desde el calendario), se muestra.
  useEffect(() => { setTexto((t) => (aISO(t) === value ? t : aTexto(value))) }, [value])

  const escribir = (t: string) => {
    const nuevo = enmascarar(t)
    setTexto(nuevo)
    if (!nuevo) onChange('')
    else { const iso = aISO(nuevo); if (iso) onChange(iso) }
  }
  const invalida = texto !== '' && aISO(texto) === null

  return (
    <span className={`campo-fecha${invalida ? ' invalida' : ''}`}>
      <input type="text" inputMode="numeric" placeholder="dd/mm/aaaa" value={texto} disabled={disabled}
        required={required} autoFocus={autoFocus} maxLength={10} aria-label={resto['aria-label']}
        aria-invalid={invalida || undefined} onKeyDown={onKeyDown}
        onChange={(e) => escribir(e.target.value)} onBlur={() => { if (invalida) setTexto(aTexto(value)) }} />
      <input ref={calendario} type="date" tabIndex={-1} aria-hidden value={value} max={max} min={min}
        onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="campo-fecha-boton" disabled={disabled} title="Elegir en el calendario"
        aria-label="Abrir calendario" tabIndex={-1}
        onClick={() => { try { calendario.current?.showPicker() } catch { calendario.current?.focus() } }}>▦</button>
    </span>
  )
}

/** Hora de 24 hs (HH:MM). */
export function CampoHora({ value, onChange, disabled, ...resto }: { value: string; onChange: (h: string) => void; disabled?: boolean; 'aria-label'?: string }) {
  const [texto, setTexto] = useState(value)
  useEffect(() => { setTexto(value) }, [value])
  const valida = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
  const escribir = (t: string) => {
    const d = t.replace(/\D/g, '').slice(0, 4)
    const nuevo = d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d
    setTexto(nuevo)
    if (valida(nuevo)) onChange(nuevo)
  }
  return (
    <input className={`campo-hora${texto && !valida(texto) ? ' invalida' : ''}`} type="text" inputMode="numeric"
      placeholder="hh:mm" maxLength={5} value={texto} disabled={disabled} aria-label={resto['aria-label'] ?? 'Hora'}
      onChange={(e) => escribir(e.target.value)} onBlur={() => { if (!valida(texto)) setTexto(value) }} />
  )
}

/** Mes y año ('AAAA-MM') con dos listas: los nombres de los meses siempre en castellano. */
export function CampoMes({ value, onChange, autoFocus }: { value: string; onChange: (p: string) => void; autoFocus?: boolean }) {
  const anio = Number(value.slice(0, 4))
  const mes = Number(value.slice(5, 7))
  const actual = new Date().getFullYear()
  const anios = Array.from(new Set([actual - 2, actual - 1, actual, actual + 1, anio])).sort()
  return (
    <span className="campo-mes">
      <select value={mes} autoFocus={autoFocus} aria-label="Mes" onChange={(e) => onChange(`${anio}-${dos(Number(e.target.value))}`)}>
        {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select value={anio} aria-label="Año" onChange={(e) => onChange(`${e.target.value}-${dos(mes)}`)}>
        {anios.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
    </span>
  )
}

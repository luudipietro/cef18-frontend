import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { CobroResumen } from '../api/tipos'
import { useSesion } from '../auth/AuthContext'
import { CampoFecha } from '../components/Campos'
import { dinero, fechaHora, hoyISO, sumarDias } from '../utils/formato'
import { esTactil } from '../utils/pantalla'

type Estado = '' | 'VIGENTE' | 'ANULADO'

/** Módulo 2: historial de cobros. Desde acá se abre el comprobante para reimprimir, anular o corregir la fecha. */
export function Cobros() {
  const navegar = useNavigate()
  const { puede } = useSesion()
  const [params, setParams] = useSearchParams()
  const hoy = hoyISO()
  const desde = params.get('desde') ?? hoy
  const hasta = params.get('hasta') ?? hoy
  const q = params.get('q') ?? ''
  const estado = (params.get('estado') ?? '') as Estado
  const [cobros, setCobros] = useState<CobroResumen[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [foco, setFoco] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  /** Cambia los filtros (quedan en la dirección: al volver del comprobante se conservan). */
  const filtrar = (cambios: Record<string, string>) => {
    const n = Object.fromEntries(params)
    for (const [k, v] of Object.entries(cambios)) { if (v) n[k] = v; else delete n[k] }
    setParams(n, { replace: true })
  }

  useEffect(() => {
    let vigente = true
    setCargando(true)
    const id = setTimeout(() => {
      // Al buscar un socio o un comprobante se busca en todo el historial, sin importar las fechas.
      api<CobroResumen[]>('/cobros', { params: { desde: q ? null : desde, hasta: q ? null : hasta, q, estado } })
        .then((r) => { if (vigente) { setCobros(r); setFoco(0); setError('') } })
        .catch((e) => vigente && setError(e.message))
        .finally(() => vigente && setCargando(false))
    }, 180)
    return () => { vigente = false; clearTimeout(id) }
  }, [desde, hasta, q, estado])

  useEffect(() => {
    const enfocar = () => input.current?.focus()
    window.addEventListener('cef18:buscar', enfocar)
    return () => window.removeEventListener('cef18:buscar', enfocar)
  }, [])

  const vigentes = useMemo(() => cobros.filter((c) => c.estado === 'VIGENTE'), [cobros])
  const total = vigentes.reduce((a, c) => a + c.monto_total, 0)
  const porMetodo = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of vigentes) if (!c.metodos.includes('+')) m.set(c.metodos, (m.get(c.metodos) ?? 0) + c.monto_total)
    return m
  }, [vigentes])
  const mixtos = vigentes.filter((c) => c.metodos.includes('+')).length

  const rango = (d: string, h: string) => filtrar({ desde: d, hasta: h })
  const primeroDelMes = `${hoy.slice(0, 8)}01`
  const esRango = (d: string, h: string) => desde === d && hasta === h

  const onTecla = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && cobros[foco]) { e.preventDefault(); navegar(`/comprobante/${cobros[foco].id}`) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setFoco((f) => Math.min(f + 1, cobros.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setFoco((f) => Math.max(f - 1, 0)) }
    else if (e.key === 'Escape') filtrar({ q: '' })
  }

  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>Cobros</h1>
        <p className="ayuda">Historial de cobros · buscá por socio o Nº de comprobante · Enter abre el comprobante (reimprimir, anular o cambiar la fecha)</p>
      </div>
      <div className="buscador-fila">
        <div className="buscador">
          <span className="lupa" aria-hidden>⌕</span>
          <input ref={input} autoFocus={!esTactil()} value={q} placeholder="Apellido, DNI o Nº de comprobante…" aria-label="Buscar cobro"
            onChange={(e) => filtrar({ q: e.target.value })} onKeyDown={onTecla} />
          <span className="buscador-info">{cargando ? 'buscando…' : `${cobros.length} cobro${cobros.length === 1 ? '' : 's'}`}</span>
        </div>
        <select className="chip" value={estado} onChange={(e) => filtrar({ estado: e.target.value })} aria-label="Estado">
          <option value="">Vigentes y anulados</option>
          <option value="VIGENTE">Solo vigentes</option>
          <option value="ANULADO">Solo anulados</option>
        </select>
      </div>
      <div className={`fila-entre filtros-fecha${q ? ' inactivo' : ''}`} title={q ? 'Al buscar, se busca en todo el historial' : undefined}>
        <div className="fila-derecha">
          <button className={`chip${esRango(hoy, hoy) ? ' on' : ''}`} onClick={() => rango(hoy, hoy)}>Hoy</button>
          <button className={`chip${esRango(sumarDias(hoy, -1), sumarDias(hoy, -1)) ? ' on' : ''}`}
            onClick={() => rango(sumarDias(hoy, -1), sumarDias(hoy, -1))}>Ayer</button>
          <button className={`chip${esRango(sumarDias(hoy, -6), hoy) ? ' on' : ''}`} onClick={() => rango(sumarDias(hoy, -6), hoy)}>Últimos 7 días</button>
          <button className={`chip${esRango(primeroDelMes, hoy) ? ' on' : ''}`} onClick={() => rango(primeroDelMes, hoy)}>Este mes</button>
          <label className="rango">Desde <CampoFecha value={desde} onChange={(v) => filtrar({ desde: v })} max={hasta} aria-label="Desde" /></label>
          <label className="rango">Hasta <CampoFecha value={hasta} onChange={(v) => filtrar({ hasta: v })} aria-label="Hasta" /></label>
        </div>
        {q && <span className="suave">Buscando en todo el historial</span>}
        {puede('SECRETARIO', 'ADMIN') && <button className="btn-principal" onClick={() => navegar('/socios')}>+ NUEVO COBRO</button>}
      </div>
      {error && <div className="error" role="alert">{error}</div>}

      {cobros.length > 0 ? (
        <div className="desliza">
          <table className="lista-socios tabla-cobros">
          <thead>
            <tr><th>Comprobante</th><th>Fecha y hora</th><th>Socio</th><th>Concepto</th><th>Forma de pago</th>
              <th className="derecha">Importe</th><th>Estado</th><th>Atendió</th></tr>
          </thead>
          <tbody>
            {cobros.map((c, i) => (
              <tr key={c.id} className={`${i === foco ? 'foco' : ''}${c.estado === 'ANULADO' ? ' baja anulado' : ''}`}
                onClick={() => navegar(`/comprobante/${c.id}`)} onMouseEnter={() => setFoco(i)}>
                <td className="numero">{c.numero}</td>
                <td>{fechaHora(c.fecha_hora)}{c.fecha_corregida && <span className="marca-fecha" title="La fecha del cobro se modificó (ver el comprobante)"> ✎</span>}</td>
                <td className="nombre">{c.socio} <small className="suave">Nº {String(c.numero_socio).padStart(4, '0')}</small></td>
                <td>{c.conceptos}</td>
                <td>{c.metodos}</td>
                <td className="derecha importe-liq">{dinero(c.monto_total)}</td>
                <td>{c.estado === 'ANULADO' ? <span className="badge gris">ANULADO</span> : <span className="badge ok">VIGENTE</span>}</td>
                <td className="suave">{c.atendio}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}>
                {vigentes.length} cobro{vigentes.length === 1 ? '' : 's'} vigente{vigentes.length === 1 ? '' : 's'}
                {[...porMetodo].map(([m, v]) => <span key={m} className="suave"> · {m} {dinero(v)}</span>)}
                {mixtos > 0 && <span className="suave"> · {mixtos} con pago dividido</span>}
              </td>
              <td className="derecha importe-liq">{dinero(total)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
        </div>
      ) : !cargando && <div className="vacio">{q ? `No hay cobros que coincidan con «${q}».` : 'No hay cobros entre esas fechas.'}</div>}
    </section>
  )
}

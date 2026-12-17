import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Categoria } from '../../api/tipos'
import escudo from '../../assets/escudo-negro.png'
import { useSesion } from '../../auth/AuthContext'
import { CampoFecha } from '../../components/Campos'
import { descargarCsv, type Celda } from '../../utils/csv'
import { dinero2, fecha, fechaHora, hoyISO, nombrePeriodo, sumarDias } from '../../utils/formato'

/* Piezas comunes de los reportes: datos, filtros, hoja imprimible, tabla con subtotales y CSV. */

/** Trae los datos de un reporte cada vez que cambian los parámetros. */
export function useDatos<T>(ruta: string | null, params: Record<string, string | number | boolean | null | undefined> = {}) {
  const [datos, setDatos] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const clave = JSON.stringify(params)
  useEffect(() => {
    if (!ruta) return
    let vigente = true
    setCargando(true)
    const id = setTimeout(() => {
      api<T>(ruta, { params: JSON.parse(clave) })
        .then((r) => { if (vigente) { setDatos(r); setError('') } })
        .catch((e) => { if (vigente) { setDatos(null); setError(e.message) } })
        .finally(() => vigente && setCargando(false))
    }, 150)
    return () => { vigente = false; clearTimeout(id) }
  }, [ruta, clave])
  return { datos, error, cargando }
}

// ---------------------------------------------------------------- tabla

export interface Columna<T> {
  titulo: string
  valor: (f: T) => Celda
  /** Cómo se ve en pantalla e impreso (por defecto, según el tipo). */
  mostrar?: (f: T) => ReactNode
  tipo?: 'texto' | 'dinero' | 'numero' | 'fecha'
  /** Se suma en los subtotales y en el total. */
  total?: boolean
  /** Solo va en el CSV (por ejemplo, la categoría cuando la tabla ya está agrupada por categoría). */
  soloCsv?: boolean
  clase?: string
}

const formatear = (v: Celda, tipo: Columna<unknown>['tipo']) => {
  if (v === null || v === undefined || v === '') return ''
  if (tipo === 'dinero') return dinero2(Number(v))
  if (tipo === 'fecha') return fecha(String(v))
  return String(v)
}

const esNumero = (c: Columna<never>) => c.tipo === 'dinero' || c.tipo === 'numero'

interface PropsTabla<T> {
  columnas: Columna<T>[]
  filas: T[]
  clave: (f: T) => string | number
  /** Agrupa las filas (en el orden en que vienen) con un título y un subtotal por grupo. */
  grupo?: (f: T) => string
  tituloGrupo?: (g: string, filas: T[]) => ReactNode
  /** Si la fila suma en los totales (los anulados no). */
  cuenta?: (f: T) => boolean
  claseFila?: (f: T) => string
  alClic?: (f: T) => void
  textoTotal?: string
}

export function TablaReporte<T>({ columnas, filas, clave, grupo, tituloGrupo, cuenta = () => true, claseFila,
  alClic, textoTotal = 'Total' }: PropsTabla<T>) {
  const visibles = columnas.filter((c) => !c.soloCsv)
  const conTotal = visibles.some((c) => c.total)
  const grupos = useMemo(() => {
    const m = new Map<string, T[]>()
    for (const f of filas) {
      const g = grupo ? grupo(f) : ''
      m.set(g, [...(m.get(g) ?? []), f])
    }
    return [...m]
  }, [filas, grupo])

  const fila_total = (lista: T[], texto: string, clase: string) => {
    const sumables = lista.filter(cuenta)
    const primera = visibles.findIndex((c) => c.total)
    return (
      <tr className={clase}>
        <td colSpan={Math.max(primera, 1)}>{texto}</td>
        {visibles.slice(Math.max(primera, 1)).map((c, i) => (
          <td key={i} className={esNumero(c as Columna<never>) ? 'mono' : ''}>
            {c.total ? formatear(sumables.reduce((s, f) => s + Number(c.valor(f) ?? 0), 0), c.tipo) : ''}
          </td>
        ))}
      </tr>
    )
  }

  return (
    <table className="comp-tabla tabla-reporte">
      <thead>
        <tr>{visibles.map((c) => <th key={c.titulo} className={`${esNumero(c as Columna<never>) ? 'num' : 'txt'} ${c.clase ?? ''}`}>{c.titulo}</th>)}</tr>
      </thead>
      {grupos.map(([g, lista]) => (
        <tbody key={g || 'todas'}>
          {grupo && (
            <tr className="grupo"><td colSpan={visibles.length}>{tituloGrupo ? tituloGrupo(g, lista) : g}</td></tr>
          )}
          {lista.map((f) => (
            <tr key={clave(f)} className={`${claseFila?.(f) ?? ''}${alClic ? ' clic' : ''}`} onClick={alClic && (() => alClic(f))}>
              {visibles.map((c) => (
                <td key={c.titulo} className={`${esNumero(c as Columna<never>) ? 'mono' : 'txt'} ${c.clase ?? ''}`}>
                  {c.mostrar ? c.mostrar(f) : formatear(c.valor(f), c.tipo)}
                </td>
              ))}
            </tr>
          ))}
          {grupo && conTotal && grupos.length > 1 && fila_total(lista, `Subtotal ${g}`, 'subtotal')}
        </tbody>
      ))}
      {conTotal && filas.length > 0 && <tfoot>{fila_total(filas, textoTotal, 'total')}</tfoot>}
    </table>
  )
}

/** Descarga las filas tal como se ven (con las columnas solo para el CSV). */
export function csvDe<T>(nombre: string, columnas: Columna<T>[], filas: T[]) {
  descargarCsv(`${nombre}_${hoyISO()}`, columnas.map((c) => c.titulo), filas.map((f) => columnas.map((c) => c.valor(f))))
}

// ---------------------------------------------------------------- página y hoja

/** Hoja A4 en blanco y negro con el encabezado del club (se ve igual en pantalla e impresa). */
export function Hoja({ titulo, detalle, derecha, horizontal, salto, children }: {
  titulo: string; detalle?: ReactNode; derecha?: ReactNode; horizontal?: boolean; salto?: boolean; children: ReactNode
}) {
  const { usuario } = useSesion()
  const [emitido] = useState(() => new Date())
  return (
    <article className={`comprobante planilla planilla-reporte${horizontal ? ' horizontal' : ''}${salto ? ' salto' : ''}`}>
      <header>
        <img src={escudo} alt="" />
        <div className="comp-club">
          <h2>Club Educador de Fútbol 18</h2>
          <p className="reporte-titulo">{titulo}</p>
          {detalle && <p>{detalle}</p>}
        </div>
        <div className="comp-numero">
          {derecha}
          <p className="suave">Emitido el {fechaHora(emitido)}</p>
          <p className="suave">{usuario?.nombre_completo}</p>
        </div>
      </header>
      {children}
    </article>
  )
}

export function PaginaReporte({ titulo, ayuda, filtros, onCsv, error, cargando, children }: {
  titulo: string; ayuda: string; filtros?: ReactNode; onCsv?: () => void; error?: string; cargando?: boolean; children: ReactNode
}) {
  return (
    <section className="pagina reporte">
      <div className="titulo-fila no-imprimir">
        <Link to="/reportes" className="enlace volver">← Reportes</Link>
        <h1>{titulo}</h1>
        <p className="ayuda">{ayuda}</p>
      </div>
      <div className="filtros-reporte no-imprimir">
        <div className="filtros">{filtros}</div>
        <div className="acciones">
          {cargando && <span className="suave">cargando…</span>}
          {onCsv && <button className="btn-secundario" onClick={onCsv}>Descargar CSV</button>}
          <button className="btn-secundario" onClick={() => window.print()}>Imprimir / PDF <kbd>Ctrl P</kbd></button>
        </div>
      </div>
      {error && <div className="error no-imprimir" role="alert">{error}</div>}
      {children}
    </section>
  )
}

// ---------------------------------------------------------------- filtros

const lunes = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`)
  return sumarDias(iso, -((d.getDay() + 6) % 7))
}

export interface Rango { desde: string; hasta: string }

export function rangoInicial(tipo: 'semana' | 'mes'): Rango {
  const hoy = hoyISO()
  return { desde: tipo === 'semana' ? lunes(hoy) : `${hoy.slice(0, 8)}01`, hasta: hoy }
}

/** Desde / hasta con atajos: esta semana, la anterior, este mes y el anterior. */
export function RangoFechas({ valor, onChange }: { valor: Rango; onChange: (r: Rango) => void }) {
  const hoy = hoyISO()
  const lun = lunes(hoy)
  const primero = `${hoy.slice(0, 8)}01`
  const finMesPasado = sumarDias(primero, -1)
  const atajos: [string, Rango][] = [
    ['Esta semana', { desde: lun, hasta: hoy }],
    ['Semana pasada', { desde: sumarDias(lun, -7), hasta: sumarDias(lun, -1) }],
    ['Este mes', { desde: primero, hasta: hoy }],
    ['Mes pasado', { desde: `${finMesPasado.slice(0, 8)}01`, hasta: finMesPasado }],
  ]
  return (
    <>
      {atajos.map(([t, r]) => (
        <button key={t} className={`chip${r.desde === valor.desde && r.hasta === valor.hasta ? ' on' : ''}`} onClick={() => onChange(r)}>{t}</button>
      ))}
      <label className="rango">Desde <CampoFecha value={valor.desde} onChange={(v) => onChange({ ...valor, desde: v })} max={valor.hasta} aria-label="Desde" /></label>
      <label className="rango">Hasta <CampoFecha value={valor.hasta} onChange={(v) => onChange({ ...valor, hasta: v })} aria-label="Hasta" /></label>
    </>
  )
}

export const textoRango = (r: Rango) => (r.desde === r.hasta ? `Del ${fecha(r.desde)}` : `Del ${fecha(r.desde)} al ${fecha(r.hasta)}`)

export interface Periodo { clave: string; desde: string; hasta: string; estado: 'CERRADA' | 'BORRADOR' | 'EN_CURSO' }

export const textoPeriodo = (p: Periodo) => `${nombrePeriodo(p.clave)} (${fecha(p.desde).slice(0, 5)} al ${fecha(p.hasta).slice(0, 5)})`

/** Elige un rango de períodos de cierre (meses de liquidación). Vacío = los últimos seis. */
export function SelectorPeriodos({ valor, onChange }: { valor: { desde: string; hasta: string }; onChange: (v: { desde: string; hasta: string }) => void }) {
  const { datos } = useDatos<Periodo[]>('/reportes/periodos')
  const periodos = datos ?? []
  const opciones = (
    <>{periodos.map((p) => <option key={p.clave} value={p.clave}>{textoPeriodo(p)}{p.estado === 'EN_CURSO' ? ' · en curso' : ''}</option>)}</>
  )
  return (
    <>
      <button className={`chip${!valor.desde && !valor.hasta ? ' on' : ''}`} onClick={() => onChange({ desde: '', hasta: '' })}>Últimos 6</button>
      <label className="rango">Desde
        <select className="chip" value={valor.desde} onChange={(e) => onChange({ ...valor, desde: e.target.value })} aria-label="Desde el período">
          <option value="">—</option>{opciones}
        </select>
      </label>
      <label className="rango">Hasta
        <select className="chip" value={valor.hasta} onChange={(e) => onChange({ ...valor, hasta: e.target.value })} aria-label="Hasta el período">
          <option value="">—</option>{opciones}
        </select>
      </label>
    </>
  )
}

export function SelectorCategoria({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const { datos } = useDatos<Categoria[]>('/catalogos/categorias')
  return (
    <select className="chip" value={valor} onChange={(e) => onChange(e.target.value)} aria-label="Categoría">
      <option value="">Todas las categorías</option>
      {(datos ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
    </select>
  )
}

/** Alterna entre ver cantidades e importes en los cuadros por período. */
export function SelectorVer({ valor, onChange }: { valor: 'cantidad' | 'importe'; onChange: (v: 'cantidad' | 'importe') => void }) {
  return (
    <span className="selector-ver">
      {(['cantidad', 'importe'] as const).map((v) => (
        <button key={v} className={`chip${valor === v ? ' on' : ''}`} onClick={() => onChange(v)}>{v === 'cantidad' ? 'Cantidad de cuotas' : 'Importes'}</button>
      ))}
    </span>
  )
}


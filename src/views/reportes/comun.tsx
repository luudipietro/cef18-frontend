import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Categoria } from '../../api/tipos'
import escudo from '../../assets/escudo-negro.png'
import { useSesion } from '../../auth/AuthContext'
import { CampoFecha } from '../../components/Campos'
import { descargarExcel, type ValorCelda } from '../../utils/excel'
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
  valor: (f: T) => ValorCelda
  /** Cómo se ve en pantalla e impreso (por defecto, según el tipo). */
  mostrar?: (f: T) => ReactNode
  tipo?: 'texto' | 'dinero' | 'numero' | 'fecha'
  /** Se suma en los subtotales y en el total. */
  total?: boolean
  /** Solo va en el Excel (por ejemplo, la categoría cuando la tabla ya está agrupada por categoría). */
  soloExcel?: boolean
  clase?: string
}

const formatear = (v: ValorCelda, tipo: Columna<unknown>['tipo']) => {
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
  const visibles = columnas.filter((c) => !c.soloExcel)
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
        <td colSpan={Math.max(primera, 1)}><span className="pegado">{texto}</span></td>
        {visibles.slice(Math.max(primera, 1)).map((c, i) => (
          <td key={i} className={esNumero(c as Columna<never>) ? 'mono' : ''}>
            {c.total ? formatear(sumables.reduce((s, f) => s + Number(c.valor(f) ?? 0), 0), c.tipo) : ''}
          </td>
        ))}
      </tr>
    )
  }

  // En el celular la tabla puede no entrar en la hoja: se desliza dentro de su marco (la primera columna queda fija) y se avisa.
  const marco = useRef<HTMLDivElement>(null)
  const [ancha, setAncha] = useState(false)
  useEffect(() => {
    const m = marco.current
    if (!m) return
    const medir = () => setAncha(m.scrollWidth > m.clientWidth + 4)
    const observador = new ResizeObserver(medir)
    observador.observe(m)
    if (m.firstElementChild) observador.observe(m.firstElementChild)
    return () => observador.disconnect()
  }, [])

  return (
    <>
    {ancha && <p className="aviso-desliza no-imprimir" aria-hidden>Deslizá la tabla hacia la izquierda para ver todas las columnas →</p>}
    <div className="marco-reporte" ref={marco}>
    <table className="comp-tabla tabla-reporte">
      <thead>
        <tr>{visibles.map((c) => <th key={c.titulo} className={`${esNumero(c as Columna<never>) ? 'num' : 'txt'} ${c.clase ?? ''}`}>{c.titulo}</th>)}</tr>
      </thead>
      {grupos.map(([g, lista]) => (
        <tbody key={g || 'todas'}>
          {grupo && (
            <tr className="grupo"><td colSpan={visibles.length}><span className="pegado">{tituloGrupo ? tituloGrupo(g, lista) : g}</span></td></tr>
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
    </div>
    </>
  )
}

/** Descarga las filas en una planilla de Excel (con las columnas que solo van en el Excel). */
export function excelDe<T>(nombre: string, hojaNombre: string, columnas: Columna<T>[], filas: T[]) {
  descargarExcel(`${nombre}_${hoyISO()}`, hojaNombre, columnas.map((c) => ({ titulo: c.titulo, tipo: c.tipo })),
    filas.map((f) => columnas.map((c) => c.valor(f))))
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

export function PaginaReporte({ titulo, ayuda, filtros, onExcel, error, cargando, children }: {
  titulo: string; ayuda: string; filtros?: ReactNode; onExcel?: () => void; error?: string; cargando?: boolean; children: ReactNode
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
          {onExcel && <button className="btn-secundario" onClick={onExcel}>Descargar Excel</button>}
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

export function rangoInicial(tipo: 'semana' | 'mes' | 'anio'): Rango {
  const hoy = hoyISO()
  const desde = tipo === 'semana' ? lunes(hoy) : tipo === 'mes' ? `${hoy.slice(0, 8)}01` : `${hoy.slice(0, 4)}-01-01`
  return { desde, hasta: hoy }
}

/** Desde / hasta con atajos: esta semana, la anterior, este mes y el anterior (o este año y el anterior). */
export function RangoFechas({ valor, onChange, anual = false }: { valor: Rango; onChange: (r: Rango) => void; anual?: boolean }) {
  const hoy = hoyISO()
  const lun = lunes(hoy)
  const primero = `${hoy.slice(0, 8)}01`
  const finMesPasado = sumarDias(primero, -1)
  const anio = Number(hoy.slice(0, 4))
  const atajos: [string, Rango][] = anual ? [
    ['Este mes', { desde: primero, hasta: hoy }],
    ['Mes pasado', { desde: `${finMesPasado.slice(0, 8)}01`, hasta: finMesPasado }],
    ['Este año', { desde: `${anio}-01-01`, hasta: hoy }],
    ['Año pasado', { desde: `${anio - 1}-01-01`, hasta: `${anio - 1}-12-31` }],
  ] : [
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

export interface Periodo { clave: string; desde: string; hasta: string; estado: 'CERRADA' | 'BORRADOR' | 'EN_CURSO' | 'MES' | 'RANGO' }

/** Encabezado de la columna de un período: el mes (de la liquidación o calendario) o, si es todo junto, «Total». */
export const nombreColumna = (p: Periodo) =>
  p.clave === 'total' ? 'Total del rango' : p.estado === 'EN_CURSO' ? 'Período en curso' : nombrePeriodo(p.clave)

export const textoPeriodo = (p: Periodo) => `${nombreColumna(p)} (${fecha(p.desde).slice(0, 5)} al ${fecha(p.hasta).slice(0, 5)})`

export type Agrupar = 'cierre' | 'mes' | 'total'
export const TEXTO_AGRUPAR: Record<Agrupar, string> = { cierre: 'Por período de cierre', mes: 'Por mes', total: 'Todo junto' }

/** Cómo se arman las columnas: períodos de cierre de liquidación, meses calendario o una sola con todo el rango. */
export function SelectorAgrupar({ valor, onChange }: { valor: Agrupar; onChange: (v: Agrupar) => void }) {
  return (
    <select className="chip" value={valor} onChange={(e) => onChange(e.target.value as Agrupar)} aria-label="Agrupar"
      title="Período de cierre: del día siguiente a un cierre de liquidación hasta el próximo">
      {(Object.keys(TEXTO_AGRUPAR) as Agrupar[]).map((k) => <option key={k} value={k}>{TEXTO_AGRUPAR[k]}</option>)}
    </select>
  )
}

export function SelectorCategoria({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const { datos } = useDatos<Categoria[]>('/categorias')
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


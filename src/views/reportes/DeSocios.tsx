import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MESES, dni, estadoSeguro, nombrePeriodo } from '../../utils/formato'
import {
  Hoja, PaginaReporte, RangoFechas, SelectorCategoria, TablaReporte, excelDe, rangoInicial, textoRango, useDatos,
  type Columna, type Rango,
} from './comun'

/* Reportes de socios: los ven los tres roles. */

interface Asegurado {
  fecha: string; socio_id: number; apellido: string; nombre: string; dni: string; fecha_nacimiento: string | null
  genero: string | null; categoria: string; modalidad: string; estado_seguro: string; comprobante: string; monto: number
}

/** 5.1 · Socios asegurados entre dos fechas, para informar a la aseguradora (RF-14). */
export function ReporteSeguros() {
  const [rango, setRango] = useState<Rango>(() => rangoInicial('semana'))
  const { datos, error, cargando } = useDatos<Asegurado[]>('/reportes/seguros', { ...rango })
  const filas = datos ?? []
  const columnas: Columna<Asegurado>[] = [
    { titulo: 'Pagó el', valor: (f) => f.fecha, tipo: 'fecha' },
    { titulo: 'Apellido', valor: (f) => f.apellido.toUpperCase() },
    { titulo: 'Nombre', valor: (f) => f.nombre },
    { titulo: 'DNI', valor: (f) => f.dni, mostrar: (f) => dni(f.dni) },
    { titulo: 'Nacimiento', valor: (f) => f.fecha_nacimiento, tipo: 'fecha' },
    { titulo: 'Categoría', valor: (f) => f.categoria },
    { titulo: 'Modalidad', valor: (f) => f.modalidad },
    { titulo: 'Estado', valor: (f) => f.estado_seguro },
  ]
  // Para la aseguradora: solo los datos de la persona, ordenados por apellido.
  const columnasExcel: Columna<Asegurado>[] = [
    { titulo: 'Apellido', valor: (f) => f.apellido.toUpperCase() },
    { titulo: 'Nombre', valor: (f) => f.nombre },
    { titulo: 'DNI', valor: (f) => f.dni, tipo: 'numero' },
    { titulo: 'Nacimiento', valor: (f) => f.fecha_nacimiento, tipo: 'fecha' },
  ]
  const alfabetico = [...filas].sort((a, b) => a.apellido.localeCompare(b.apellido, 'es') || a.nombre.localeCompare(b.nombre, 'es'))
  return (
    <PaginaReporte titulo="Seguros para la aseguradora" ayuda="Socios que pagaron el seguro (pago único o la 1ª cuota) en el rango elegido"
      filtros={<RangoFechas valor={rango} onChange={setRango} />} onExcel={() => excelDe('asegurados', 'Asegurados', columnasExcel, alfabetico)}
      error={error} cargando={cargando}>
      <Hoja titulo="Socios asegurados" detalle={`${textoRango(rango)} · con el seguro en cuotas figuran al pagar la 1ª`}
        derecha={<h1>{filas.length}</h1>} horizontal>
        {filas.length ? <TablaReporte columnas={columnas} filas={filas} clave={(f) => f.socio_id} />
          : !cargando && <p className="vacio">Nadie pagó el seguro en esas fechas.</p>}
      </Hoja>
    </PaginaReporte>
  )
}

interface Deudor {
  socio_id: number; apellido: string; nombre: string; dni: string; categoria: string; adulto_nombre: string | null
  adulto_telefono: string | null; meses: string[]; cantidad_cuotas: number; deuda_cuotas: number; deuda_seguro: number
  total: number
}

/** «2026-03» → «Mar» (o «Mar 25» si no es de este año). */
const mesCorto = (p: string) => {
  const m = MESES[Number(p.slice(5, 7)) - 1].slice(0, 3)
  return p.slice(0, 4) === String(new Date().getFullYear()) ? m : `${m} ${p.slice(2, 4)}`
}

/** 5.2 · Socios activos con cuotas o seguro impagos, por categoría. */
export function ReporteDeudores() {
  const navegar = useNavigate()
  const [categoria, setCategoria] = useState('')
  const [minimo, setMinimo] = useState(0)
  const { datos, error, cargando } = useDatos<{ corte: string; filas: Deudor[] }>('/reportes/deudores',
    { categoria_id: categoria || null, minimo_cuotas: minimo })
  const filas = datos?.filas ?? []
  const columnas: Columna<Deudor>[] = [
    { titulo: 'Categoría', valor: (f) => f.categoria, soloExcel: true },
    { titulo: 'Socio', valor: (f) => `${f.apellido.toUpperCase()}, ${f.nombre}` },
    { titulo: 'DNI', valor: (f) => f.dni, mostrar: (f) => dni(f.dni) },
    { titulo: 'Adulto responsable', valor: (f) => f.adulto_nombre },
    { titulo: 'Teléfono', valor: (f) => f.adulto_telefono },
    { titulo: 'Meses que debe', valor: (f) => f.meses.map(mesCorto).join(', '), clase: 'meses' },
    { titulo: 'Cuotas', valor: (f) => f.cantidad_cuotas, tipo: 'numero', total: true },
    { titulo: 'Deuda de cuotas', valor: (f) => f.deuda_cuotas, tipo: 'dinero', total: true },
    { titulo: 'Seguro', valor: (f) => f.deuda_seguro, tipo: 'dinero', total: true },
    { titulo: 'Total', valor: (f) => f.total, tipo: 'dinero', total: true },
  ]
  const corte = datos ? nombrePeriodo(datos.corte) : ''
  return (
    <PaginaReporte titulo="Deudores" ayuda="La cuota del mes cuenta como deuda desde el día 16 · clic en un socio para cobrarle"
      filtros={<>
        <SelectorCategoria valor={categoria} onChange={setCategoria} />
        {[[0, 'Toda deuda'], [2, '2 cuotas o más'], [3, '3 cuotas o más']].map(([v, t]) => (
          <button key={v} className={`chip${minimo === v ? ' on' : ''}`} onClick={() => setMinimo(Number(v))}>{t}</button>
        ))}
      </>}
      onExcel={() => excelDe('deudores', 'Deudores', columnas, filas)} error={error} cargando={cargando}>
      <Hoja titulo="Deudores" detalle={`Cuotas hasta ${corte} y seguros impagos · socios activos${minimo ? ` · ${minimo} cuotas o más` : ''}`}
        derecha={<h1>{filas.length}</h1>} horizontal>
        {filas.length ? (
          <TablaReporte columnas={columnas} filas={filas} clave={(f) => f.socio_id} grupo={(f) => f.categoria}
            tituloGrupo={(g, l) => <>{g} <span className="suave">· {l.length} socio{l.length === 1 ? '' : 's'}</span></>}
            alClic={(f) => navegar(`/cobros/${f.socio_id}`)} textoTotal="Total general" />
        ) : !cargando && <p className="vacio">No hay deudores con ese filtro.</p>}
      </Hoja>
    </PaginaReporte>
  )
}

interface SocioPlanilla {
  socio_id: number; apellido: string; nombre: string; dni: string; categoria: string; profesores: string[]
  temporada: string; seguro_pagadas: number; seguro_cuotas: number; deuda: number
}

const MARCA: Record<string, string> = { P: '✓', D: '✗', A: '—', F: '' }
const seguroTexto = (f: SocioPlanilla) => estadoSeguro(f.seguro_pagadas, f.seguro_cuotas)?.texto ?? 'Sí'

/** Qué significa cada casillero de la temporada (va arriba de cada hoja). */
function Leyenda() {
  return (
    <p className="leyenda-planilla">
      <span><b>✓</b> pagó la cuota</span>
      <span><b>✗</b> la debe (pendiente o pagada en parte)</span>
      <span><b>—</b> cuota anulada</span>
      <span><b className="casillero-vacio" /> sin cuota ese mes (antes de su ingreso o todavía no generada)</span>
    </p>
  )
}

/** 5.3 · Una hoja por categoría con los socios, sus 12 meses y el seguro: la que se le da al profesor. */
export function ReportePlanilla() {
  const anioActual = new Date().getFullYear()
  const [categoria, setCategoria] = useState('')
  const [anio, setAnio] = useState(anioActual)
  const { datos, error, cargando } = useDatos<SocioPlanilla[]>('/reportes/planilla-categorias', { categoria_id: categoria || null, anio })
  const filas = datos ?? []
  const meses: Columna<SocioPlanilla>[] = MESES.map((m, i) => ({
    titulo: m.slice(0, 3), clase: 'mes-col',
    valor: (f) => ({ P: 'Pagó', D: 'Debe', A: 'Anulada', F: '' })[f.temporada[i]] ?? '',
    mostrar: (f) => <span className={`marca-${f.temporada[i]}`}>{MARCA[f.temporada[i]]}</span>,
  }))
  const columnas: Columna<SocioPlanilla>[] = [
    { titulo: 'Categoría', valor: (f) => f.categoria, soloExcel: true },
    { titulo: 'Socio', valor: (f) => `${f.apellido.toUpperCase()}, ${f.nombre}` },
    { titulo: 'DNI', valor: (f) => f.dni, mostrar: (f) => dni(f.dni) },
    ...meses,
    { titulo: 'Seguro', valor: seguroTexto, mostrar: (f) => <strong>{seguroTexto(f)}</strong> },
  ]
  const porCategoria = [...filas.reduce((m, f) => m.set(f.categoria, [...(m.get(f.categoria) ?? []), f]), new Map<string, SocioPlanilla[]>())]
  return (
    <PaginaReporte titulo="Planilla por categoría" ayuda="Una hoja por categoría con los 12 meses de cada socio y su seguro"
      filtros={<>
        <SelectorCategoria valor={categoria} onChange={setCategoria} />
        <select className="chip" value={anio} onChange={(e) => setAnio(Number(e.target.value))} aria-label="Año">
          {[anioActual - 1, anioActual, anioActual + 1].map((a) => <option key={a} value={a}>Temporada {a}</option>)}
        </select>
      </>}
      onExcel={() => excelDe(`planilla_${anio}`, `Temporada ${anio}`, columnas, filas)} error={error} cargando={cargando}>
      {porCategoria.map(([cat, lista]) => (
        <Hoja key={cat} titulo={`Planilla de la categoría · temporada ${anio}`}
          detalle={lista[0].profesores.length ? `Profesores: ${lista[0].profesores.join(' · ')}` : 'Sin profesor asignado'}
          derecha={<><h1>{cat.toUpperCase()}</h1><p>{lista.length} socio{lista.length === 1 ? '' : 's'}</p></>} horizontal salto>
          <Leyenda />
          <TablaReporte columnas={columnas} filas={lista} clave={(f) => f.socio_id} />
        </Hoja>
      ))}
      {!filas.length && !cargando && <p className="vacio">No hay socios activos en esa categoría.</p>}
    </PaginaReporte>
  )
}

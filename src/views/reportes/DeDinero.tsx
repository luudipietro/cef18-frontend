import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { dinero2, fecha, fechaHora, nombrePeriodo } from '../../utils/formato'
import {
  Hoja, PaginaReporte, RangoFechas, SelectorPeriodos, SelectorVer, TablaReporte, csvDe, rangoInicial, textoPeriodo,
  textoRango, useDatos, type Columna, type Periodo, type Rango,
} from './comun'

/* Reportes con la plata del club: los ven el encargado de pagos y el administrador. */

interface Valor { cantidad: number; importe: number }
interface FilaCategoria { categoria: string; valores: Valor[] }

const textoPeriodos = (sel: { desde: string; hasta: string }, n: number) =>
  !sel.desde && !sel.hasta ? `Últimos ${n} períodos de cierre` : 'Períodos de cierre elegidos'

/** Cuadro categoría × período (cantidad o importe), con total por fila y por columna. */
function columnasMatriz(titulos: string[], ver: 'cantidad' | 'importe'): Columna<FilaCategoria>[] {
  const tipo = ver === 'cantidad' ? 'numero' : 'dinero'
  return [
    { titulo: 'Categoría', valor: (f) => f.categoria },
    ...titulos.map((t, i): Columna<FilaCategoria> => ({ titulo: t, valor: (f) => f.valores[i][ver], tipo, total: true })),
    { titulo: 'Total', valor: (f) => f.valores.reduce((s, v) => s + v[ver], 0), tipo, total: true, clase: 'fuerte' },
  ]
}

/** 5.4 · Cuotas cobradas por categoría en cada período de cierre. */
export function ReporteCuotas() {
  const [sel, setSel] = useState({ desde: '', hasta: '' })
  const [ver, setVer] = useState<'cantidad' | 'importe'>('cantidad')
  const { datos, error, cargando } = useDatos<{ periodos: Periodo[]; filas: FilaCategoria[] }>('/reportes/cuotas', sel)
  const periodos = datos?.periodos ?? []
  const columnas = columnasMatriz(periodos.map((p) => nombrePeriodo(p.clave)), ver)
  return (
    <PaginaReporte titulo="Cuotas cobradas por período" ayuda="Período de cierre: del día siguiente a un cierre de liquidación hasta el próximo"
      filtros={<><SelectorPeriodos valor={sel} onChange={setSel} /><SelectorVer valor={ver} onChange={setVer} /></>}
      onCsv={() => csvDe(`cuotas_${ver}`, columnas, datos?.filas ?? [])} error={error} cargando={cargando}>
      <Hoja titulo={ver === 'cantidad' ? 'Cuotas cobradas por categoría (cantidad)' : 'Cuotas cobradas por categoría (importe)'}
        detalle={textoPeriodos(sel, periodos.length)} horizontal>
        <p className="periodos-detalle">{periodos.map((p) => textoPeriodo(p) + (p.estado === 'EN_CURSO' ? ' · en curso' : '')).join(' · ')}</p>
        {datos?.filas.length ? <TablaReporte columnas={columnas} filas={datos.filas} clave={(f) => f.categoria} />
          : !cargando && <p className="vacio">No se cobraron cuotas en esos períodos.</p>}
        <p className="suave">La categoría es la actual del socio. Una cuota pagada en partes dentro del mismo período cuenta una vez; el importe es lo cobrado, con los descuentos.</p>
      </Hoja>
    </PaginaReporte>
  )
}

interface LiqHistorica { id: number; clave: string; desde: string; hasta: string; total: number; adelantos: number; neto: number }

/** 5.5 · Lo liquidado a profesores por categoría en las liquidaciones cerradas. */
export function ReporteLiquidaciones() {
  const navegar = useNavigate()
  const [sel, setSel] = useState({ desde: '', hasta: '' })
  const [ver, setVer] = useState<'cantidad' | 'importe'>('importe')
  const { datos, error, cargando } = useDatos<{ liquidaciones: LiqHistorica[]; filas: FilaCategoria[] }>('/reportes/liquidaciones', sel)
  const liqs = datos?.liquidaciones ?? []
  const columnas = columnasMatriz(liqs.map((l) => nombrePeriodo(l.clave)), ver)
  const columnasResumen: Columna<LiqHistorica>[] = [
    { titulo: 'Liquidación', valor: (l) => nombrePeriodo(l.clave) },
    { titulo: 'Cuotas cobradas', valor: (l) => `${fecha(l.desde)} al ${fecha(l.hasta)}` },
    { titulo: 'Liquidado', valor: (l) => l.total, tipo: 'dinero', total: true },
    { titulo: 'Adelantos descontados', valor: (l) => l.adelantos, tipo: 'dinero', total: true },
    { titulo: 'Neto pagado', valor: (l) => l.neto, tipo: 'dinero', total: true, clase: 'fuerte' },
  ]
  return (
    <PaginaReporte titulo="Histórico de liquidaciones" ayuda="Solo liquidaciones cerradas · clic en una liquidación para abrirla"
      filtros={<><SelectorPeriodos valor={sel} onChange={setSel} /><SelectorVer valor={ver} onChange={setVer} /></>}
      onCsv={() => csvDe(`liquidaciones_${ver}`, columnas, datos?.filas ?? [])} error={error} cargando={cargando}>
      <Hoja titulo="Pago a profesores por categoría" detalle={!sel.desde && !sel.hasta ? 'Últimas liquidaciones cerradas' : 'Liquidaciones cerradas elegidas'} horizontal>
        {liqs.length ? <>
          <TablaReporte columnas={columnas} filas={datos!.filas} clave={(f) => f.categoria} />
          <h3 className="planilla-subtitulo">Totales por liquidación</h3>
          <TablaReporte columnas={columnasResumen} filas={liqs} clave={(l) => l.id} alClic={(l) => navegar(`/profes/liquidaciones/${l.id}`)} />
        </> : !cargando && <p className="vacio">No hay liquidaciones cerradas en esos períodos.</p>}
      </Hoja>
    </PaginaReporte>
  )
}

interface IngresoPeriodo extends Periodo { cuotas: number; seguros: number; metodos: number[]; total: number }

/** 5.6 · Ingresos por período de cierre: por concepto y por forma de pago. */
export function ReporteIngresos() {
  const [sel, setSel] = useState({ desde: '', hasta: '' })
  const { datos, error, cargando } = useDatos<{ metodos: string[]; filas: IngresoPeriodo[] }>('/reportes/ingresos', sel)
  const filas = datos?.filas ?? []
  const columnas: Columna<IngresoPeriodo>[] = [
    { titulo: 'Período', valor: (f) => nombrePeriodo(f.clave), mostrar: (f) => <>{nombrePeriodo(f.clave)}<small className="suave"> {fecha(f.desde).slice(0, 5)} al {fecha(f.hasta).slice(0, 5)}{f.estado === 'EN_CURSO' ? ' · en curso' : ''}</small></> },
    { titulo: 'Desde', valor: (f) => f.desde, soloCsv: true },
    { titulo: 'Hasta', valor: (f) => f.hasta, soloCsv: true },
    { titulo: 'Cuotas', valor: (f) => f.cuotas, tipo: 'dinero', total: true },
    { titulo: 'Seguros', valor: (f) => f.seguros, tipo: 'dinero', total: true, clase: 'separa' },
    ...(datos?.metodos ?? []).map((m, i): Columna<IngresoPeriodo> => ({ titulo: m, valor: (f) => f.metodos[i], tipo: 'dinero', total: true })),
    { titulo: 'Total', valor: (f) => f.total, tipo: 'dinero', total: true, clase: 'fuerte' },
  ]
  return (
    <PaginaReporte titulo="Ingresos por forma de pago" ayuda="Lo cobrado (cobros vigentes) en cada período de cierre, por concepto y por forma de pago"
      filtros={<SelectorPeriodos valor={sel} onChange={setSel} />} onCsv={() => csvDe('ingresos', columnas, filas)}
      error={error} cargando={cargando}>
      <Hoja titulo="Ingresos por período de cierre" detalle={textoPeriodos(sel, filas.length)} horizontal>
        {filas.length ? <TablaReporte columnas={columnas} filas={filas} clave={(f) => f.clave} />
          : !cargando && <p className="vacio">No hay períodos para mostrar.</p>}
        <p className="suave">Cuotas + Seguros y la suma de las formas de pago son dos maneras de abrir el mismo total.</p>
      </Hoja>
    </PaginaReporte>
  )
}

interface DiaCaja {
  fecha: string; estado: string; fondo_inicial: number; ingresos: number; otros_medios: number; egresos: number
  saldo: number; efectivo_contado: number | null; diferencia: number | null; cambio_despues_del_cierre: boolean
  observacion: string | null
}

const ESTADO_CAJA: Record<string, string> = { ABIERTA: 'Abierta', CERRADA: 'Cerrada', SIN_ABRIR: 'Sin abrir' }

/** 5.7 · Un renglón por día: fondo, ingresos en efectivo, egresos, saldo y arqueo. */
export function ReporteCaja() {
  const navegar = useNavigate()
  const [rango, setRango] = useState<Rango>(() => rangoInicial('mes'))
  const { datos, error, cargando } = useDatos<DiaCaja[]>('/reportes/caja', { ...rango })
  const filas = datos ?? []
  const columnas: Columna<DiaCaja>[] = [
    { titulo: 'Día', valor: (f) => f.fecha, tipo: 'fecha' },
    { titulo: 'Caja', valor: (f) => ESTADO_CAJA[f.estado] },
    { titulo: 'Fondo', valor: (f) => f.fondo_inicial, tipo: 'dinero' },
    { titulo: 'Ingresos efectivo', valor: (f) => f.ingresos, tipo: 'dinero', total: true },
    { titulo: 'Egresos', valor: (f) => f.egresos, tipo: 'dinero', total: true },
    { titulo: 'Saldo', valor: (f) => f.saldo, tipo: 'dinero' },
    { titulo: 'Contado', valor: (f) => f.efectivo_contado, tipo: 'dinero' },
    {
      titulo: 'Diferencia', valor: (f) => f.diferencia, tipo: 'dinero', total: true,
      mostrar: (f) => f.diferencia === null ? '' : <>{f.diferencia < 0 ? '− ' : ''}{dinero2(Math.abs(f.diferencia))}{f.cambio_despues_del_cierre && <span title="Cambió algo después del cierre"> ✎</span>}</>,
    },
    { titulo: 'Transf. / débito', valor: (f) => f.otros_medios, tipo: 'dinero', total: true },
    { titulo: 'Observación', valor: (f) => f.observacion, clase: 'obs' },
  ]
  return (
    <PaginaReporte titulo="Resumen de caja" ayuda="Clic en un día para abrir su caja · ✎ cambió algo después del cierre (la diferencia es la actual)"
      filtros={<RangoFechas valor={rango} onChange={setRango} />} onCsv={() => csvDe('caja', columnas, filas)}
      error={error} cargando={cargando}>
      <Hoja titulo="Resumen de caja diaria" detalle={textoRango(rango)} horizontal>
        {filas.length ? <TablaReporte columnas={columnas} filas={filas} clave={(f) => f.fecha} alClic={(f) => navegar(`/caja?fecha=${f.fecha}`)}
          claseFila={(f) => (f.diferencia ? 'con-diferencia' : '')} />
          : !cargando && <p className="vacio">No hubo movimientos de caja en esas fechas.</p>}
        <p className="suave">Las transferencias y el débito no entran en la caja: se muestran aparte.</p>
      </Hoja>
    </PaginaReporte>
  )
}

interface Egreso {
  id: number; fecha_hora: string; concepto: string; concepto_texto: string; persona: string | null; detalle: string | null
  monto: number; estado: string; motivo_anulacion: string | null; usuario: string | null; liquidacion: string | null
}

/** 5.8 · Gastos, adelantos y devoluciones, agrupados por concepto. */
export function ReporteEgresos() {
  const [rango, setRango] = useState<Rango>(() => rangoInicial('mes'))
  const [concepto, setConcepto] = useState('')
  const [anulados, setAnulados] = useState(false)
  const { datos, error, cargando } = useDatos<Egreso[]>('/reportes/egresos', { ...rango, concepto: concepto || null, incluir_anulados: anulados })
  const filas = [...(datos ?? [])].sort((a, b) => a.concepto.localeCompare(b.concepto) || a.fecha_hora.localeCompare(b.fecha_hora))
  const columnas: Columna<Egreso>[] = [
    { titulo: 'Concepto', valor: (f) => f.concepto_texto, soloCsv: true },
    { titulo: 'Fecha', valor: (f) => fechaHora(f.fecha_hora) },
    { titulo: 'Persona', valor: (f) => f.persona },
    { titulo: 'Detalle', valor: (f) => f.estado === 'ANULADO' ? `${f.detalle ?? ''} (ANULADO: ${f.motivo_anulacion})` : f.detalle, clase: 'obs' },
    { titulo: 'Descontado en', valor: (f) => f.liquidacion },
    { titulo: 'Cargó', valor: (f) => f.usuario },
    { titulo: 'Importe', valor: (f) => f.monto, tipo: 'dinero', total: true },
  ]
  return (
    <PaginaReporte titulo="Egresos por concepto" ayuda="Gastos, adelantos a profesores y devoluciones a socios"
      filtros={<>
        <RangoFechas valor={rango} onChange={setRango} />
        <select className="chip" value={concepto} onChange={(e) => setConcepto(e.target.value)} aria-label="Concepto">
          <option value="">Todos los conceptos</option>
          <option value="GASTO">Gastos</option>
          <option value="ADELANTO">Adelantos a profesores</option>
          <option value="DEVOLUCION">Devoluciones</option>
        </select>
        <label className="check-linea"><input type="checkbox" checked={anulados} onChange={(e) => setAnulados(e.target.checked)} /> Ver anulados</label>
      </>}
      onCsv={() => csvDe('egresos', columnas, filas)} error={error} cargando={cargando}>
      <Hoja titulo="Egresos de caja por concepto" detalle={`${textoRango(rango)}${anulados ? ' · los anulados no suman' : ''}`}>
        {filas.length ? <TablaReporte columnas={columnas} filas={filas} clave={(f) => f.id} grupo={(f) => f.concepto_texto}
          cuenta={(f) => f.estado === 'VIGENTE'} claseFila={(f) => (f.estado === 'ANULADO' ? 'tachado' : '')} textoTotal="Total de egresos" />
          : !cargando && <p className="vacio">No hay egresos en esas fechas.</p>}
      </Hoja>
    </PaginaReporte>
  )
}

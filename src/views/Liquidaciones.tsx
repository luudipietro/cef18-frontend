import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Liquidacion, LiquidacionResumen } from '../api/tipos'
import { CampoFecha, CampoMes } from '../components/Campos'
import { Confirmacion } from '../components/Confirmacion'
import { SubnavProfes } from '../components/SubnavProfes'
import { ESTADO_LIQ, dinero, fecha, hoyISO, nombrePeriodo, sumarDias } from '../utils/formato'

function NuevaLiquidacion({ lista, onListo, onCancelar }: {
  lista: LiquidacionResumen[]; onListo: (l: Liquidacion) => void; onCancelar: () => void
}) {
  const hoy = hoyISO()
  // «Desde» propuesto: el día siguiente al último cierre (editable).
  const ultimoCierre = lista.filter((l) => l.estado === 'CERRADA').map((l) => l.fecha_hasta).sort().at(-1)
  const [periodo, setPeriodo] = useState(hoy.slice(0, 7))
  const [desde, setDesde] = useState(ultimoCierre ? sumarDias(ultimoCierre, 1) : '')
  const [hasta, setHasta] = useState(hoy)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const generar = async () => {
    setError('')
    if (!hasta) { setError('Falta el día de cierre (hasta).'); return }
    if (desde && desde > hasta) { setError('El «desde» no puede ser posterior al «hasta».'); return }
    setOcupado(true)
    try {
      onListo(await api<Liquidacion>('/liquidaciones', {
        method: 'POST', body: { periodo, fecha_desde: desde || undefined, fecha_hasta: hasta } }))
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <Confirmacion titulo="Nueva liquidación" textoConfirmar="GENERAR BORRADOR" onConfirmar={generar}
      onCancelar={onCancelar} ocupado={ocupado} enfocarBoton={false}>
      <div className="form-modal">
        <label className="campo ancho-total">Mes que se liquida
          <CampoMes value={periodo} autoFocus onChange={setPeriodo} />
        </label>
        <label className="campo">Cuotas cobradas desde
          <CampoFecha value={desde} onChange={setDesde} max={hasta} />
        </label>
        <label className="campo">Hasta (día de cierre)
          <CampoFecha value={hasta} onChange={setHasta} required />
        </label>
        <p className="nota ancho-total">Entran las cuotas que quedaron <strong>pagadas</strong> entre esas dos fechas (inclusive)
          y todavía no se liquidaron.{ultimoCierre ? <> La última liquidación cerró el {fecha(ultimoCierre)}.</>
            : <> Si dejás el «desde» vacío, se toma desde el primer cobro sin liquidar.</>} Se genera un borrador: se
          puede revisar y recalcular antes de cerrarlo.</p>
      </div>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

/** Módulo 3: historial de liquidaciones del pago a profesores. */
export function Liquidaciones() {
  const navegar = useNavigate()
  const [lista, setLista] = useState<LiquidacionResumen[]>([])
  const [nueva, setNueva] = useState(false)
  const [error, setError] = useState('')

  const cargar = useCallback(() => {
    api<LiquidacionResumen[]>('/liquidaciones').then(setLista).catch((e) => setError(e.message))
  }, [])
  useEffect(cargar, [cargar])

  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>Pago a profesores</h1>
        <p className="ayuda">Liquidación mensual por categoría según las cuotas cobradas</p>
      </div>
      <div className="fila-entre">
        <SubnavProfes />
        <button className="btn-principal" onClick={() => { setError(''); setNueva(true) }}>+ NUEVA LIQUIDACIÓN</button>
      </div>
      {error && <div className="error" role="alert">{error}</div>}

      {lista.length === 0 ? <p className="vacio">Todavía no hay liquidaciones.</p> : (
        <div className="desliza">
          <table className="lista-socios">
          <thead>
            <tr><th>Período</th><th>Cuotas cobradas del</th><th>Estado</th><th className="derecha">Cuotas</th>
              <th className="derecha">Total</th><th>Generada por</th></tr>
          </thead>
          <tbody>
            {lista.map((l) => (
              <tr key={l.id} className={l.estado === 'ANULADA' ? 'baja' : ''} onClick={() => navegar(`/profes/liquidaciones/${l.id}`)}>
                <td className="nombre">{nombrePeriodo(l.periodo)}</td>
                <td>{fecha(l.fecha_desde)} al {fecha(l.fecha_hasta)}</td>
                <td><span className={`badge ${ESTADO_LIQ[l.estado].clase}`}>{ESTADO_LIQ[l.estado].texto}</span></td>
                <td className="derecha">{l.cantidad_cuotas}</td>
                <td className="derecha importe-liq">{dinero(l.total)}</td>
                <td className="suave">{l.generada_por}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      {nueva && <NuevaLiquidacion lista={lista} onCancelar={() => setNueva(false)}
        onListo={(l) => navegar(`/profes/liquidaciones/${l.id}`)} />}
    </section>
  )
}

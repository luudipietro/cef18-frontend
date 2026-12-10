import { useState } from 'react'
import { api } from '../api/client'
import type { CambioFecha, Comprobante } from '../api/tipos'
import { fechaHora, horaLocal, hoyISO, isoLocal } from '../utils/formato'
import { CampoFecha, CampoHora } from './Campos'
import { Confirmacion } from './Confirmacion'

interface Props {
  cobroId: number
  fechaActual: string
  onListo: (c: Comprobante) => void
  onCancelar: () => void
}

/** Corrige la fecha de un cobro: pide la fecha, la hora y el motivo. Queda registrado quién y cuándo. */
export function CambiarFecha({ cobroId, fechaActual, onListo, onCancelar }: Props) {
  const actual = new Date(fechaActual)
  const [dia, setDia] = useState(isoLocal(actual))
  const [hora, setHora] = useState(horaLocal(actual))
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const guardar = async () => {
    if (!dia) { setError('Indicá la fecha.'); return }
    if (dia > hoyISO()) { setError('La fecha no puede ser futura.'); return }
    if (motivo.trim().length < 3) { setError('Indicá el motivo del cambio.'); return }
    setOcupado(true)
    try {
      onListo(await api<Comprobante>(`/cobros/${cobroId}/fecha`, {
        method: 'POST', body: { fecha_hora: `${dia}T${hora}:00`, motivo } }))
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <Confirmacion titulo="Cambiar la fecha del cobro" textoConfirmar="GUARDAR FECHA" onConfirmar={guardar}
      onCancelar={onCancelar} ocupado={ocupado} enfocarBoton={false}>
      <p>Comprobante Nº {String(cobroId).padStart(8, '0')} · fecha actual <strong>{fechaHora(actual)}</strong>.</p>
      <div className="fila-fecha-hora">
        <label className="campo">Fecha del pago<CampoFecha value={dia} onChange={setDia} max={hoyISO()} autoFocus /></label>
        <label className="campo corto">Hora<CampoHora value={hora} onChange={setHora} /></label>
      </div>
      <label className="campo">Motivo
        <input value={motivo} placeholder="Ej.: pagó el viernes y se cargó el lunes" onChange={(e) => setMotivo(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); guardar() } }} />
      </label>
      <p className="suave">El cambio queda registrado con la fecha anterior, el motivo y quién lo hizo. Cambia el día en que
        cuenta el cobro (para la liquidación a profesores y la caja).</p>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

/** Historial de los cambios de fecha de un cobro. */
export function HistorialFechas({ cambios }: { cambios: CambioFecha[] }) {
  if (cambios.length === 0) return null
  return (
    <div className="historial-fechas no-imprimir">
      <strong>Fecha del cobro modificada</strong>
      <ul>
        {cambios.map((c, i) => (
          <li key={i}>
            {c.al_registrar
              ? <>Registrado el {fechaHora(c.fecha_anterior)} con fecha <strong>{fechaHora(c.fecha_nueva)}</strong></>
              : <>{fechaHora(c.fecha_hora)}: de {fechaHora(c.fecha_anterior)} a <strong>{fechaHora(c.fecha_nueva)}</strong></>}
            {' '}por {c.usuario}. Motivo: {c.motivo}
          </li>
        ))}
      </ul>
    </div>
  )
}

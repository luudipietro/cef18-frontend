import { useState } from 'react'
import { api } from '../api/client'
import type { Comprobante } from '../api/tipos'
import { dinero } from '../utils/formato'
import { Confirmacion } from './Confirmacion'

interface Props {
  cobroId: number
  total: number
  onListo: (c: Comprobante) => void
  onCancelar: () => void
}

/** Anula un cobro registrado por error: pide el motivo y confirma. */
export function AnularCobro({ cobroId, total, onListo, onCancelar }: Props) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const anular = async () => {
    if (motivo.trim().length < 3) { setError('Indicá el motivo de la anulación.'); return }
    setOcupado(true)
    try {
      onListo(await api<Comprobante>(`/cobros/${cobroId}/anular`, { method: 'POST', body: { motivo } }))
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <Confirmacion titulo="¿Anular el cobro?" textoConfirmar="ANULAR COBRO" onConfirmar={anular} onCancelar={onCancelar}
      ocupado={ocupado} enfocarBoton={false} peligro>
      <p>Comprobante Nº {String(cobroId).padStart(8, '0')} por <strong>{dinero(total)}</strong>.</p>
      <p className="suave">Los cargos que cancelaba vuelven a quedar pendientes. El cobro no se borra: queda registrado como
        anulado, con el motivo y quién lo anuló.</p>
      <label className="campo">Motivo
        <input autoFocus value={motivo} placeholder="Ej.: se cobró al socio equivocado" onChange={(e) => setMotivo(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); anular() } }} />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

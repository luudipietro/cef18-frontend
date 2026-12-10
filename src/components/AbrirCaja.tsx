import { useState } from 'react'
import { api } from '../api/client'
import type { CajaDia } from '../api/tipos'
import { Confirmacion } from './Confirmacion'

/** Importe escrito con coma decimal y puntos de miles: «20.000» o «1234,50». */
export const aImporte = (t: string) => (t.trim() === '' ? NaN : Number(t.replace(/\./g, '').replace(',', '.')))
export const limpiarImporte = (t: string) => t.replace(/[^\d,.]/g, '')

interface Props {
  explicacion?: string            // por qué se pide (por ejemplo, al cobrar en efectivo)
  onListo: (c: CajaDia) => void
  onCancelar: () => void
}

/** Apertura de la caja de hoy con el fondo fijo con que arranca. */
export function AbrirCaja({ explicacion, onListo, onCancelar }: Props) {
  const [fondo, setFondo] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const abrir = async () => {
    const monto = aImporte(fondo)
    if (!(monto >= 0)) { setError('Indicá el fondo con que arranca la caja (puede ser 0).'); return }
    setOcupado(true)
    setError('')
    try {
      onListo(await api<CajaDia>('/caja/abrir', { method: 'POST', body: { fondo_inicial: monto } }))
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <Confirmacion titulo="Abrir la caja de hoy" textoConfirmar="ABRIR CAJA" onConfirmar={abrir} onCancelar={onCancelar}
      ocupado={ocupado} enfocarBoton={false}>
      {explicacion && <p className="aviso-regla">{explicacion}</p>}
      <label className="campo">Fondo inicial ($ en efectivo al abrir)
        <input autoFocus inputMode="decimal" value={fondo} placeholder="Ej.: 20.000" onChange={(e) => setFondo(limpiarImporte(e.target.value))}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); abrir() } }} />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

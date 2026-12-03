import { forwardRef } from 'react'
import type { SocioResumen } from '../api/tipos'
import { dinero } from '../utils/formato'
import { Temporada } from './Temporada'

interface Props {
  socio: SocioResumen
  activo: boolean
  accion: string
  onElegir: () => void
  onEditar?: () => void
}

/** Resultado de búsqueda con forma de credencial de socio. */
export const CarnetMini = forwardRef<HTMLButtonElement, Props>(function CarnetMini(
  { socio, activo, accion, onElegir, onEditar }, ref) {
  const debe = socio.deuda > 0
  return (
    <div className={`carnet-mini${activo ? ' foco' : ''}${socio.activo ? '' : ' baja'}`}>
      <button ref={ref} className="carnet-mini-cuerpo" onClick={onElegir}
        aria-label={`${socio.apellido}, ${socio.nombre}. ${accion}`}>
        <div className="carnet-mini-cabeza">
          <div>
            <div className="carnet-nombre">{socio.apellido.toUpperCase()}, {socio.nombre}</div>
            <div className="carnet-datos">{socio.categoria} · {socio.arancel}</div>
          </div>
          <div className="carnet-numero">
            <span>{String(socio.numero_socio).padStart(4, '0')}</span>
            <small>Nº SOCIO</small>
          </div>
        </div>
        <Temporada estados={socio.temporada} />
        <div className="carnet-mini-pie">
          {!socio.activo ? <span className="badge gris">DE BAJA</span>
            : debe ? <span className="badge debe">DEBE {dinero(socio.deuda)}</span>
              : <span className="badge ok">AL DÍA</span>}
          {activo && <span className="carnet-accion">{accion} ↵</span>}
        </div>
      </button>
      {onEditar && (
        <button className="carnet-editar" onClick={onEditar} title="Ver / editar ficha" aria-label="Editar ficha">✎</button>
      )}
    </div>
  )
})

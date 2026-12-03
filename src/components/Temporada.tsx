import { MESES, MESES_CORTOS } from '../utils/formato'

const ESTADOS: Record<string, { clase: string; texto: string }> = {
  P: { clase: 'pago', texto: 'Pagado' },
  D: { clase: 'debe', texto: 'Debe' },
  A: { clase: 'anulado', texto: 'Anulado' },
  F: { clase: 'futuro', texto: 'A generar' },
}

/** Los 12 meses de la cuota social, como casilleros de un fixture. */
export function Temporada({ estados, grande = false }: { estados: string; grande?: boolean }) {
  return (
    <div className={`temporada${grande ? ' grande' : ''}`} role="list" aria-label="Temporada de cuotas">
      {estados.split('').map((e, i) => (
        <div key={i} className="mes" role="listitem" title={`${MESES[i]}: ${ESTADOS[e]?.texto ?? ''}`}>
          <span className={`casilla ${ESTADOS[e]?.clase ?? ''}`}>{e === 'A' ? '×' : ''}</span>
          <span className="letra">{MESES_CORTOS[i]}</span>
        </div>
      ))}
    </div>
  )
}

export function LeyendaTemporada() {
  return (
    <div className="leyenda">
      {Object.entries(ESTADOS).map(([k, v]) => (
        <span key={k}><span className={`casilla mini ${v.clase}`}>{k === 'A' ? '×' : ''}</span>{v.texto}</span>
      ))}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Comprobante as TComprobante } from '../api/tipos'
import escudo from '../assets/escudo-negro.png'
import { useSesion } from '../auth/AuthContext'
import { AnularCobro } from '../components/AnularCobro'
import { dinero2, dni, escribiendo, fechaHora } from '../utils/formato'

/** Comprobante imprimible en blanco y negro (la barra y los botones se ocultan al imprimir). */
export function Comprobante() {
  const { cobroId } = useParams()
  const navegar = useNavigate()
  const [c, setC] = useState<TComprobante | null>(null)
  const [error, setError] = useState('')
  const [anulando, setAnulando] = useState(false)
  const { puede } = useSesion()

  useEffect(() => { api<TComprobante>(`/cobros/${cobroId}/comprobante`).then(setC).catch((e) => setError(e.message)) }, [cobroId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anulando || escribiendo(e) || e.ctrlKey || e.altKey) return
      if (e.key === 'Enter') navegar('/cobros')
      else if (e.key === 'Escape' && c) navegar(`/cobros/${c.socio_id}`)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navegar, c, anulando])

  if (!c) return <section className="pagina">{error ? <div className="error">{error}</div> : <p className="vacio">Cargando…</p>}</section>
  const hayDescuento = c.lineas.some((l) => l.descuento_pct > 0)
  const anulado = c.estado === 'ANULADO'

  return (
    <section className="pagina comprobante-pagina">
      <div className="acciones no-imprimir">
        {anulado ? <span className="ok-grande rojo">✕ Cobro anulado</span> : <span className="ok-grande">✓ Cobro registrado</span>}
        {!anulado && puede('SECRETARIO', 'ADMIN') &&
          <button className="btn-secundario peligro" onClick={() => setAnulando(true)}>Anular cobro</button>}
        <button className="btn-secundario" onClick={() => navegar(`/cobros/${c.socio_id}`)}>Volver al socio <kbd>Esc</kbd></button>
        <button className="btn-secundario" onClick={() => window.print()}>Imprimir <kbd>Ctrl P</kbd></button>
        <button className="btn-principal" onClick={() => navegar('/cobros')}>NUEVO COBRO <kbd>↵</kbd></button>
      </div>
      {anulado && (
        <div className="aviso-anulado no-imprimir">
          Anulado el {fechaHora(c.fecha_anulacion!)} por {c.anulado_por}. Motivo: {c.motivo_anulacion}
        </div>
      )}
      <article className={`comprobante${anulado ? ' anulado' : ''}`}>
        {anulado && <div className="sello-anulado" aria-hidden>ANULADO</div>}
        <header>
          <img src={escudo} alt="" />
          <div className="comp-club">
            <h2>Club Educador de Fútbol 18</h2>
            <p>Social y Cultural Asociación Civil</p>
            <p>San Miguel de Tucumán</p>
          </div>
          <div className="comp-numero">
            <h1>RECIBO</h1>
            <p className="mono">Nº {c.numero}</p>
            <p className="mono">{fechaHora(c.fecha_hora)}</p>
          </div>
        </header>
        <dl className="comp-datos">
          <dt>Socio</dt><dd>{c.socio} — Nº {String(c.numero_socio).padStart(4, '0')}</dd>
          <dt>DNI</dt><dd>{dni(c.dni)}</dd>
          <dt>Categoría</dt><dd>{c.categoria} · Arancel {c.arancel}</dd>
          <dt>Atendió</dt><dd>{c.atendio}</dd>
        </dl>
        <table className="comp-tabla">
          <thead><tr><th>Concepto</th><th>Nominal</th>{hayDescuento && <th>Desc.</th>}<th>Importe</th></tr></thead>
          <tbody>
            {c.lineas.map((l) => (
              <tr key={l.cargo_id}><td>{l.concepto}</td><td className="mono">{dinero2(l.monto_nominal)}</td>
                {hayDescuento && <td className="mono">{l.descuento_pct > 0 ? `${l.descuento_pct}%` : '—'}</td>}
                <td className="mono">{dinero2(l.monto_cobrado)}</td></tr>
            ))}
          </tbody>
        </table>
        {hayDescuento && <p className="comp-nota">Motivo del descuento: {c.lineas.find((l) => l.motivo_descuento)?.motivo_descuento} (autorizó {c.lineas.find((l) => l.autorizado_por)?.autorizado_por})</p>}
        <div className="comp-pie">
          <div>
            <p className="suave">Forma de pago</p>
            {c.pagos.map((p, i) => <p key={i}>{p.metodo} $ {dinero2(p.monto)}</p>)}
          </div>
          <div className="comp-total"><span>TOTAL</span><strong>$ {dinero2(c.total)}</strong></div>
        </div>
        <p className="comp-letras">{c.total_en_letras}</p>
        <p className="comp-legal">Comprobante no válido como factura.{anulado && ` ANULADO: ${c.motivo_anulacion}`}</p>
      </article>
      {anulando && <AnularCobro cobroId={c.cobro_id} total={c.total} onCancelar={() => setAnulando(false)}
        onListo={(nuevo) => { setC(nuevo); setAnulando(false) }} />}
    </section>
  )
}

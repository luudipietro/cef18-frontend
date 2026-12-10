import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Comprobante as TComprobante } from '../api/tipos'
import escudo from '../assets/escudo-negro.png'
import { useSesion } from '../auth/AuthContext'
import { AnularCobro } from '../components/AnularCobro'
import { CambiarFecha, HistorialFechas } from '../components/CambiarFecha'
import { dinero2, dni, escribiendo, fechaHora } from '../utils/formato'

type Formato = 'ticket' | 'a4'
const CLAVE_FORMATO = 'cef18.formato-recibo'
const CLAVE_DUPLICADO = 'cef18.duplicado-recibo'

/** Ticket para impresora térmica de 80 mm (72 mm imprimibles), letra grande y todo en negro. */
function Ticket({ c }: { c: TComprobante }) {
  const anulado = c.estado === 'ANULADO'
  return (
    <article className={`ticket${anulado ? ' anulado' : ''}`}>
      {anulado && <div className="ticket-anulado">ANULADO</div>}
      <img src={escudo} alt="" className="ticket-escudo" />
      <div className="ticket-club">CLUB EDUCADOR DE FÚTBOL 18</div>
      <div className="ticket-chico">Social y Cultural Asociación Civil · San Miguel de Tucumán</div>
      <hr />
      <div className="ticket-titulo">RECIBO</div>
      <div className="ticket-centro">Nº {c.numero}</div>
      <div className="ticket-centro">{fechaHora(c.fecha_hora)}</div>
      <hr />
      <div className="ticket-negrita">{c.socio}</div>
      <div>DNI {dni(c.dni)}</div>
      <div>{c.categoria} · {c.arancel}</div>
      <hr />
      {c.lineas.map((l) => (
        <div key={l.cargo_id} className="ticket-item">
          <div className="ticket-fila"><span>{l.concepto}</span><span>{dinero2(l.monto_cobrado)}</span></div>
          {l.descuento_pct > 0 && <div className="ticket-chico">  {dinero2(l.monto_nominal)} − {l.descuento_pct}% ({l.motivo_descuento})</div>}
        </div>
      ))}
      <hr />
      <div className="ticket-fila ticket-total"><span>TOTAL</span><span>$ {dinero2(c.total)}</span></div>
      <div className="ticket-letras">{c.total_en_letras}</div>
      {c.pagos.map((p, i) => <div key={i} className="ticket-fila"><span>{p.metodo}</span><span>{dinero2(p.monto)}</span></div>)}
      <hr />
      <div>Atendió: {c.atendio}</div>
      {c.lineas.some((l) => l.autorizado_por) && <div>Autorizó el descuento: {c.lineas.find((l) => l.autorizado_por)?.autorizado_por}</div>}
      <div className="ticket-chico ticket-centro ticket-pie">Comprobante no válido como factura.</div>
      {anulado && <div className="ticket-chico">ANULADO: {c.motivo_anulacion}</div>}
    </article>
  )
}

/** Duplicado de control: versión corta del recibo que queda en el club como registro. */
function Duplicado({ c, formato }: { c: TComprobante; formato: Formato }) {
  const anulado = c.estado === 'ANULADO'
  return (
    <article className={`duplicado duplicado-${formato}${anulado ? ' anulado' : ''}`}>
      <div className="corte" aria-hidden><span>✂</span></div>
      <div className="dup-titulo"><strong>DUPLICADO DE CONTROL</strong><span>CEF 18</span></div>
      <div className="ticket-fila"><span>Nº {c.numero}</span><span>{fechaHora(c.fecha_hora)}</span></div>
      <div className="ticket-negrita">{c.socio}</div>
      <div>DNI {dni(c.dni)} · {c.categoria}</div>
      <div className="dup-lineas">
        {c.lineas.map((l) => (
          <div key={l.cargo_id} className="ticket-fila"><span>{l.concepto}{l.descuento_pct > 0 ? ` (−${l.descuento_pct}%)` : ''}</span><span>{dinero2(l.monto_cobrado)}</span></div>
        ))}
      </div>
      <div className="ticket-fila dup-total"><span>TOTAL · {c.pagos.map((p) => p.metodo).join(' + ')}</span><span>$ {dinero2(c.total)}</span></div>
      <div className="ticket-chico dup-pie">Atendió: {c.atendio}{anulado ? ` · ANULADO: ${c.motivo_anulacion}` : ''}</div>
    </article>
  )
}

/** Recibo en hoja A4. */
function HojaA4({ c }: { c: TComprobante }) {
  const hayDescuento = c.lineas.some((l) => l.descuento_pct > 0)
  const anulado = c.estado === 'ANULADO'
  return (
    <article className={`comprobante hoja-a4${anulado ? ' anulado' : ''}`}>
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
        <dt>Socio</dt><dd>{c.socio}</dd>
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
  )
}

/** Comprobante imprimible en blanco y negro: ticket de 80 mm o hoja A4 (la barra y los botones no se imprimen). */
export function Comprobante() {
  const { cobroId } = useParams()
  const navegar = useNavigate()
  const [c, setC] = useState<TComprobante | null>(null)
  const [error, setError] = useState('')
  const [dialogo, setDialogo] = useState<'anular' | 'fecha' | null>(null)
  const [formato, setFormato] = useState<Formato>(() => {
    try { return (localStorage.getItem(CLAVE_FORMATO) as Formato) || 'ticket' } catch { return 'ticket' }
  })
  const [duplicado, setDuplicado] = useState(() => {
    try { return localStorage.getItem(CLAVE_DUPLICADO) !== 'no' } catch { return true }
  })
  useEffect(() => { try { localStorage.setItem(CLAVE_DUPLICADO, duplicado ? 'si' : 'no') } catch { /* sin almacenamiento */ } }, [duplicado])
  const { puede } = useSesion()
  const cobrador = puede('SECRETARIO', 'ADMIN')

  useEffect(() => { api<TComprobante>(`/cobros/${cobroId}/comprobante`).then(setC).catch((e) => setError(e.message)) }, [cobroId])
  useEffect(() => { try { localStorage.setItem(CLAVE_FORMATO, formato) } catch { /* sin almacenamiento */ } }, [formato])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogo || escribiendo(e) || e.ctrlKey || e.altKey) return
      if (e.key === 'Enter' && cobrador) navegar('/socios')
      else if (e.key === 'Escape' && c) navegar(cobrador ? `/cobros/${c.socio_id}` : '/cobros')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navegar, c, dialogo, cobrador])

  if (!c) return <section className="pagina">{error ? <div className="error">{error}</div> : <p className="vacio">Cargando…</p>}</section>
  const anulado = c.estado === 'ANULADO'

  return (
    <section className="pagina comprobante-pagina">
      <div className="acciones no-imprimir">
        {anulado ? <span className="ok-grande rojo">✕ Cobro anulado</span> : <span className="ok-grande">✓ Cobro registrado</span>}
        {!anulado && cobrador && <button className="btn-secundario" onClick={() => setDialogo('fecha')}>Cambiar fecha</button>}
        {!anulado && cobrador && <button className="btn-secundario peligro" onClick={() => setDialogo('anular')}>Anular cobro</button>}
        <button className="btn-secundario" onClick={() => navegar(cobrador ? `/cobros/${c.socio_id}` : '/cobros')}>
          {cobrador ? 'Volver al socio' : 'Volver'} <kbd>Esc</kbd></button>
        <button className="btn-secundario" onClick={() => window.print()}>Imprimir <kbd>Ctrl P</kbd></button>
        {cobrador && <button className="btn-principal" onClick={() => navegar('/socios')}>NUEVO COBRO <kbd>↵</kbd></button>}
      </div>
      <div className="fila-formato no-imprimir">
        <div className="selector-vista" role="group" aria-label="Formato de impresión">
          <button className={formato === 'ticket' ? 'on' : ''} aria-pressed={formato === 'ticket'} onClick={() => setFormato('ticket')}>Ticket 80 mm</button>
          <button className={formato === 'a4' ? 'on' : ''} aria-pressed={formato === 'a4'} onClick={() => setFormato('a4')}>Hoja A4</button>
        </div>
        <label className="check-linea"><input type="checkbox" checked={duplicado} onChange={(e) => setDuplicado(e.target.checked)} />
          Duplicado de control</label>
        {formato === 'ticket' && <span className="suave">Al imprimir, elegí la impresora de tickets; márgenes «Ninguno» y escala 100 %.</span>}
      </div>
      {anulado && (
        <div className="aviso-anulado no-imprimir">
          Anulado el {fechaHora(c.fecha_anulacion!)} por {c.anulado_por}. Motivo: {c.motivo_anulacion}
        </div>
      )}
      <HistorialFechas cambios={c.cambios_fecha} />
      <div className={`recibo-impreso recibo-${formato}`}>
        {formato === 'ticket' ? <Ticket c={c} /> : <HojaA4 c={c} />}
        {duplicado && <Duplicado c={c} formato={formato} />}
      </div>
      {dialogo === 'anular' && <AnularCobro cobroId={c.cobro_id} total={c.total} onCancelar={() => setDialogo(null)}
        onListo={(nuevo) => { setC(nuevo); setDialogo(null) }} />}
      {dialogo === 'fecha' && <CambiarFecha cobroId={c.cobro_id} fechaActual={c.fecha_hora} onCancelar={() => setDialogo(null)}
        onListo={(nuevo) => { setC(nuevo); setDialogo(null) }} />}
    </section>
  )
}

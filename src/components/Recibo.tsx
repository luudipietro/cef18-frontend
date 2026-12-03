import { useEffect, useState } from 'react'
import logo from '../assets/sintesis-negro.png'
import type { Autorizante, Cargo, MetodoPago, Socio } from '../api/tipos'
import { centavos, dinero, dinero2 } from '../utils/formato'

export interface LineaRecibo { cargo: Cargo; monto: number }
export interface Descuento { pct: number; motivo: string; autorizadoPor: string }
export interface Pago { metodoId: string; monto: string }

interface Props {
  socio: Socio
  lineas: LineaRecibo[]
  descuento: Descuento | null
  setDescuento: (d: Descuento | null) => void
  pagos: Pago[]
  setPagos: (p: Pago[]) => void
  metodos: MetodoPago[]
  autorizantes: Autorizante[]
  bloqueo: string | null          // regla de negocio que impide cobrar (por ejemplo, falta el seguro)
  onResolverBloqueo?: () => void
  onCobrar: () => void
  enviando: boolean
  error: string
}

export function calcularTotales(lineas: LineaRecibo[], descuento: Descuento | null) {
  const nominal = centavos(lineas.reduce((a, l) => a + l.monto, 0))
  const pct = descuento?.pct ?? 0
  const total = centavos(lineas.reduce((a, l) => a + centavos(l.monto * (100 - pct) / 100), 0))
  return { nominal, total, descuento: centavos(nominal - total) }
}

/** Montos de cada forma de pago: la primera se completa sola con lo que falta. */
export function montosDePago(pagos: Pago[], total: number) {
  const otros = centavos(pagos.slice(1).reduce((a, x) => a + (Number(x.monto) || 0), 0))
  return pagos.map((x, i) => (i === 0 ? centavos(total - otros) : Number(x.monto) || 0))
}

/** Ticket en blanco y negro que se "imprime" en vivo a medida que se eligen cargos. */
export function Recibo(p: Props) {
  const { nominal, total, descuento } = calcularTotales(p.lineas, p.descuento)
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setAhora(new Date()), 30_000); return () => clearInterval(id) }, [])

  const montos = montosDePago(p.pagos, total)
  const primero = montos[0] ?? 0
  const descuentoIncompleto = !!p.descuento && (p.descuento.pct <= 0 || !p.descuento.motivo.trim() || !p.descuento.autorizadoPor)
  const valido = p.lineas.length > 0 && primero >= 0 && !descuentoIncompleto && !p.bloqueo && !p.enviando

  const setPago = (i: number, campo: keyof Pago, v: string) =>
    p.setPagos(p.pagos.map((x, j) => (j === i ? { ...x, [campo]: v } : x)))

  return (
    <aside className="recibo" aria-label="Recibo en vivo">
      <div className="recibo-papel">
        <header className="recibo-cabeza">
          <img src={logo} alt="" />
          <div>
            <div className="recibo-titulo">CEF 18 · RECIBO</div>
            <div className="mono suave">Nº se asigna al cobrar · {ahora.toLocaleDateString('es-AR')} {ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        </header>
        <div className="mono">Socio: {p.socio.apellido.toUpperCase()}, {p.socio.nombre} ({String(p.socio.numero_socio).padStart(4, '0')})</div>
        <hr />
        {p.lineas.length === 0 ? (
          <p className="recibo-vacio">Marcá los cargos a cobrar y el recibo se arma acá.</p>
        ) : (
          <ul className="recibo-lineas">
            {p.lineas.map((l) => (
              <li key={l.cargo.id} className="mono entra">
                <span>{l.cargo.detalle}{l.monto < l.cargo.saldo ? ' (a cuenta)' : ''}</span>
                <span>{dinero2(l.monto)}</span>
              </li>
            ))}
            {descuento > 0 && (
              <li className="mono entra"><span>Desc. {p.descuento?.pct}% · {p.descuento?.motivo}</span><span>-{dinero2(descuento)}</span></li>
            )}
            {p.descuento && descuento > 0 && (
              <li className="mono suave"><span>  autoriza: {p.autorizantes.find((a) => String(a.id) === p.descuento?.autorizadoPor)?.nombre ?? '—'}</span></li>
            )}
          </ul>
        )}
        <hr />
        <div className="recibo-total">
          <span>TOTAL</span>
          <strong>{dinero(total)}</strong>
        </div>
        {nominal !== total && <div className="mono suave derecha">nominal {dinero(nominal)}</div>}

        <div className="recibo-descuento">
          {!p.descuento ? (
            <button className="enlace" onClick={() => p.setDescuento({ pct: 10, motivo: '', autorizadoPor: '' })}
              disabled={p.lineas.length === 0}>% Aplicar descuento</button>
          ) : (
            <div className="panel-descuento">
              <label>%<input type="number" min={1} max={100} value={p.descuento.pct}
                onChange={(e) => p.setDescuento({ ...p.descuento!, pct: Number(e.target.value) })} /></label>
              <label className="flex">Motivo<input value={p.descuento.motivo} placeholder="Ej.: pago adelantado"
                onChange={(e) => p.setDescuento({ ...p.descuento!, motivo: e.target.value })} /></label>
              <label>Autoriza<select value={p.descuento.autorizadoPor}
                onChange={(e) => p.setDescuento({ ...p.descuento!, autorizadoPor: e.target.value })}>
                <option value="">Elegir…</option>
                {p.autorizantes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select></label>
              <button className="enlace" onClick={() => p.setDescuento(null)} title="Quitar descuento">✕</button>
            </div>
          )}
        </div>

        <div className="recibo-subtitulo">Forma de pago</div>
        {p.pagos.map((x, i) => (
          <div className="pago-fila" key={i}>
            <select value={x.metodoId} onChange={(e) => setPago(i, 'metodoId', e.target.value)} aria-label="Método de pago">
              {p.metodos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
            {i === 0 ? (
              <output className={`monto-auto${primero < 0 ? ' invalido' : ''}`} title="Se completa con lo que falta">{dinero2(primero)}</output>
            ) : (
              <input className="monto" inputMode="decimal" value={x.monto} placeholder="0"
                onChange={(e) => setPago(i, 'monto', e.target.value.replace(',', '.'))} autoFocus aria-label="Monto" />
            )}
            {i > 0 && <button className="enlace" onClick={() => p.setPagos(p.pagos.filter((_, j) => j !== i))} aria-label="Quitar">✕</button>}
          </div>
        ))}
        <div className="fila-entre">
          <button className="enlace" onClick={() => p.setPagos([...p.pagos, { metodoId: String(p.metodos[1]?.id ?? p.metodos[0]?.id), monto: '' }])}
            disabled={p.lineas.length === 0 || p.pagos.length >= p.metodos.length}>+ dividir en otro método</button>
          <span className="negrita">{primero < 0 ? 'Los montos superan el total' : 'Resta: $ 0'}</span>
        </div>
      </div>

      {p.bloqueo && (
        <div className="aviso-regla" role="alert">
          {p.bloqueo}
          {p.onResolverBloqueo && <button className="enlace" onClick={p.onResolverBloqueo}>Agregar el seguro</button>}
        </div>
      )}
      {p.error && <div className="error" role="alert">{p.error}</div>}
      <button className="btn-cobrar" onClick={p.onCobrar} disabled={!valido}>
        {p.enviando ? 'COBRANDO…' : 'COBRAR'} <kbd>Ctrl ↵</kbd>
      </button>
    </aside>
  )
}

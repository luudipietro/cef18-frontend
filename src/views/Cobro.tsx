import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Autorizante, Cargo, Comprobante, EstadoCuenta, MetodoPago, Producto } from '../api/tipos'
import { useSesion } from '../auth/AuthContext'
import { Recibo, calcularTotales, type Descuento, type Pago } from '../components/Recibo'
import { LeyendaTemporada, Temporada } from '../components/Temporada'
import { centavos, dinero, escribiendo, fechaHora, iniciales } from '../utils/formato'

function siguientePeriodo(cargos: Cargo[]): string {
  const periodos = cargos.map((c) => c.periodo).filter((x): x is string => !!x).sort()
  const ultimo = periodos.at(-1)
  const base = ultimo ? new Date(Number(ultimo.slice(0, 4)), Number(ultimo.slice(5, 7)), 1) : new Date()
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}`
}

/** Carnet del socio + cargos pendientes + recibo en vivo. */
export function Cobro() {
  const { socioId } = useParams()
  const navegar = useNavigate()
  const { state } = useLocation() as { state: { recienCreado?: boolean } | null }
  const { puede } = useSesion()
  const [ec, setEc] = useState<EstadoCuenta | null>(null)
  const [metodos, setMetodos] = useState<MetodoPago[]>([])
  const [autorizantes, setAutorizantes] = useState<Autorizante[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [seleccion, setSeleccion] = useState<Record<number, string>>({}) // cargo_id -> monto a pagar
  const [foco, setFoco] = useState(0)
  const [descuento, setDescuento] = useState<Descuento | null>(null)
  const [pagos, setPagos] = useState<Pago[]>([])
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState(state?.recienCreado ? 'Socio registrado: se generaron la matrícula, el seguro y la cuota del mes.' : '')
  const [enviando, setEnviando] = useState(false)
  const [agregando, setAgregando] = useState(false)
  const cobrador = puede('SECRETARIO', 'ADMIN')
  const admin = puede('ADMIN')

  const cargar = useCallback(async () => {
    try {
      setEc(await api<EstadoCuenta>(`/socios/${socioId}/estado-cuenta`))
    } catch (e) { setError((e as Error).message) }
  }, [socioId])

  useEffect(() => {
    cargar()
    api<MetodoPago[]>('/metodos-pago').then((m) => { setMetodos(m); setPagos([{ metodoId: String(m[0]?.id ?? ''), monto: '' }]) })
    api<Producto[]>('/productos').then((p) => setProductos(p.filter((x) => !['CUOTA', 'SEGURO', 'MATRICULA'].includes(x.tipo))))
    if (cobrador) api<Autorizante[]>('/usuarios/autorizantes').then(setAutorizantes).catch(() => {})
  }, [cargar, cobrador])

  const pendientes = ec?.pendientes ?? []
  const lineas = useMemo(() => pendientes.filter((c) => c.id in seleccion)
    .map((c) => ({ cargo: c, monto: Math.min(centavos(Number(seleccion[c.id]) || 0), c.saldo) }))
    .filter((l) => l.monto > 0), [pendientes, seleccion])

  const alternar = (c: Cargo) => setSeleccion((s) => {
    const n = { ...s }
    if (c.id in n) delete n[c.id]
    else n[c.id] = String(c.saldo)
    return n
  })

  const cobrar = useCallback(async () => {
    if (!ec || lineas.length === 0) return
    const { total } = calcularTotales(lineas, descuento)
    const otros = centavos(pagos.slice(1).reduce((a, x) => a + (Number(x.monto) || 0), 0))
    const body = {
      socio_id: ec.socio.id,
      lineas: lineas.map((l) => ({
        cargo_id: l.cargo.id,
        monto_nominal: l.monto < l.cargo.saldo ? l.monto : undefined,
        ...(descuento ? { descuento_pct: descuento.pct, motivo_descuento: descuento.motivo, autorizado_por: Number(descuento.autorizadoPor) } : {}),
      })),
      pagos: pagos.map((x, i) => ({ metodo_pago_id: Number(x.metodoId), monto: i === 0 ? centavos(total - otros) : Number(x.monto) }))
        .filter((x) => x.monto > 0),
    }
    setEnviando(true)
    setError('')
    try {
      const comp = await api<Comprobante>('/cobros', { method: 'POST', body })
      navegar(`/comprobante/${comp.cobro_id}`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }, [ec, lineas, descuento, pagos, navegar])

  // Atajos: ↑↓ mueven el foco, espacio marca, Ctrl+Enter cobra, Esc vuelve a la búsqueda
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const enCuerpo = (e.target as HTMLElement | null)?.tagName === 'BODY'
      if (e.key === 'Enter' && (e.ctrlKey || enCuerpo) && lineas.length > 0) { e.preventDefault(); cobrar(); return }
      if (escribiendo(e)) return
      if (e.key === 'ArrowDown') { e.preventDefault(); setFoco((f) => Math.min(f + 1, pendientes.length - 1)) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setFoco((f) => Math.max(f - 1, 0)) }
      else if (e.key === ' ' && pendientes[foco]) { e.preventDefault(); alternar(pendientes[foco]) }
      else if (e.key === 'Escape') navegar('/cobros')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pendientes, foco, lineas, cobrar, navegar])

  const adelantar = async () => {
    if (!ec) return
    const periodo = siguientePeriodo(ec.cargos)
    try {
      const c = await api<Cargo>('/cargos/cuota-adelantada', { method: 'POST', body: { socio_id: ec.socio.id, periodo } })
      await cargar()
      setSeleccion((s) => ({ ...s, [c.id]: String(c.saldo) }))
      setAviso(`Se generó la ${c.detalle.toLowerCase()} por adelantado.`)
    } catch (e) { setError((e as Error).message) }
  }

  const agregarConcepto = async (productoId: string) => {
    if (!ec || !productoId) return
    try {
      const c = await api<Cargo>('/cargos/producto', { method: 'POST', body: { socio_id: ec.socio.id, producto_id: Number(productoId) } })
      await cargar()
      setSeleccion((s) => ({ ...s, [c.id]: String(c.saldo) }))
      setAgregando(false)
    } catch (e) { setError((e as Error).message) }
  }

  const anular = async (c: Cargo) => {
    const motivo = window.prompt(`Anular «${c.detalle}». Indicá el motivo (por ejemplo, lesión):`)
    if (!motivo?.trim()) return
    try {
      await api(`/cargos/${c.id}/anular`, { method: 'POST', body: { motivo } })
      setSeleccion((s) => { const n = { ...s }; delete n[c.id]; return n })
      await cargar()
    } catch (e) { setError((e as Error).message) }
  }

  if (!ec) return <section className="pagina">{error ? <div className="error">{error}</div> : <p className="vacio">Cargando…</p>}</section>
  const s = ec.socio

  return (
    <section className="pagina cobro">
      <div className="cobro-izq">
        <article className="carnet-grande">
          <header>
            <span>CARNET DE SOCIO</span>
            <strong>Nº {String(s.numero_socio).padStart(4, '0')}</strong>
          </header>
          <div className="carnet-grande-cuerpo">
            <div className="avatar">{iniciales(s.nombre, s.apellido)}</div>
            <div className="carnet-grande-datos">
              <h2>{s.apellido.toUpperCase()}, {s.nombre}</h2>
              <p>DNI {s.dni} · {s.categoria.nombre} · Arancel {s.arancel.nombre}</p>
              <p>{s.adulto_nombre ? `Adulto: ${s.adulto_nombre}` : 'Sin adulto responsable cargado'}{s.adulto_telefono ? ` · ${s.adulto_telefono}` : ''}</p>
            </div>
            <button className="carnet-editar fijo" onClick={() => navegar(`/socios/${s.id}`)} title="Ver / editar ficha">✎</button>
          </div>
          <div className="carnet-grande-temporada">
            <div className="fila-entre">
              <span className="etiqueta-display">TEMPORADA {ec.anio}</span>
              {!s.activo && <span className="badge gris">DE BAJA</span>}
            </div>
            <Temporada estados={ec.temporada} grande />
            <LeyendaTemporada />
          </div>
        </article>

        {aviso && <div className="aviso" role="status">{aviso} <button className="enlace" onClick={() => setAviso('')}>✕</button></div>}

        <div className="fila-entre">
          <h3 className="subtitulo">Cargos pendientes <small>espacio para marcar · Ctrl+Enter para cobrar</small></h3>
          <span className="deuda-total">Deuda: <strong>{dinero(ec.deuda)}</strong></span>
        </div>
        <ul className="cargos">
          {pendientes.length === 0 && <li className="vacio">No tiene cargos pendientes. 🎉</li>}
          {pendientes.map((c, i) => {
            const sel = c.id in seleccion
            return (
              <li key={c.id} className={`cargo${sel ? ' sel' : ''}${i === foco ? ' foco' : ''}`} onMouseEnter={() => setFoco(i)}>
                <button className="check" onClick={() => alternar(c)} aria-pressed={sel} aria-label={`Marcar ${c.detalle}`} disabled={!cobrador}>{sel ? '✓' : ''}</button>
                <span className="cargo-detalle" onClick={() => cobrador && alternar(c)}>{c.detalle}</span>
                <span className={`estado ${c.estado.toLowerCase()}`}>{c.estado}{c.estado === 'PARCIAL' ? ` · pagó ${dinero(c.monto_aplicado)}` : ''}</span>
                {sel ? (
                  <input className="monto" inputMode="decimal" value={seleccion[c.id]} aria-label="Monto a pagar"
                    title="Podés cobrar una parte (pago a cuenta)"
                    onChange={(e) => setSeleccion((x) => ({ ...x, [c.id]: e.target.value.replace(',', '.') }))} />
                ) : <span className="cargo-saldo">{dinero(c.saldo)}</span>}
                {admin && c.estado === 'PENDIENTE' && <button className="enlace rojo" onClick={() => anular(c)} title="Anular cargo">Anular</button>}
              </li>
            )
          })}
        </ul>
        {cobrador && (
          <div className="botonera">
            <button className="btn-pildora" onClick={adelantar}>+ Adelantar cuota</button>
            {!agregando ? <button className="btn-pildora" onClick={() => setAgregando(true)}>+ Torneo / otro concepto</button> : (
              <select className="btn-pildora" autoFocus defaultValue="" onChange={(e) => agregarConcepto(e.target.value)} onBlur={() => setAgregando(false)}>
                <option value="" disabled>Elegir concepto…</option>
                {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre} — {dinero(p.precio_base)}</option>)}
              </select>
            )}
          </div>
        )}
        {ec.cobros.length > 0 && (
          <details className="historial">
            <summary>Últimos cobros ({ec.cobros.length})</summary>
            <ul>
              {ec.cobros.map((c) => (
                <li key={c.id}><button className="enlace" onClick={() => navegar(`/comprobante/${c.id}`)}>Nº {String(c.id).padStart(8, '0')}</button>
                  <span>{fechaHora(c.fecha_hora)}</span><span>{c.usuario}</span><strong>{dinero(c.monto_total)}</strong></li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {cobrador ? (
        <Recibo socio={s} lineas={lineas} descuento={descuento} setDescuento={setDescuento} pagos={pagos} setPagos={setPagos}
          metodos={metodos} autorizantes={autorizantes} onCobrar={cobrar} enviando={enviando} error={error} />
      ) : (
        <aside className="recibo"><div className="recibo-papel"><p className="recibo-vacio">Tu rol permite consultar el estado de cuenta, pero no registrar cobros.</p></div></aside>
      )}
    </section>
  )
}

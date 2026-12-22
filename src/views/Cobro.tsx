import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Autorizante, CajaDia, Cargo, Comprobante, Devolucion, EstadoCuenta, MetodoPago } from '../api/tipos'
import { useSesion } from '../auth/AuthContext'
import { AbrirCaja } from '../components/AbrirCaja'
import { AnularCobro } from '../components/AnularCobro'
import { CampoMes } from '../components/Campos'
import { Confirmacion } from '../components/Confirmacion'
import { Recibo, calcularTotales, problemaFecha, montosDePago, type Descuento, type FechaCobro, type Pago } from '../components/Recibo'
import { LeyendaTemporada, Temporada } from '../components/Temporada'
import { centavos, dinero, dni, edad, escribiendo, estadoSeguro, fecha, fechaHora, iniciales } from '../utils/formato'

/** Mes siguiente a la última cuota vigente (las anuladas no cuentan). */
function siguientePeriodo(cargos: Cargo[]): string {
  const periodos = cargos.filter((c) => c.estado !== 'ANULADO').map((c) => c.periodo).filter((x): x is string => !!x).sort()
  const ultimo = periodos.at(-1)
  const base = ultimo ? new Date(Number(ultimo.slice(0, 4)), Number(ultimo.slice(5, 7)), 1) : new Date()
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}`
}

/** Datos del socio + cargos pendientes + recibo en vivo. */
export function Cobro() {
  const { socioId } = useParams()
  const navegar = useNavigate()
  const { state } = useLocation() as { state: { recienCreado?: boolean } | null }
  const { puede } = useSesion()
  const [ec, setEc] = useState<EstadoCuenta | null>(null)
  const [metodos, setMetodos] = useState<MetodoPago[]>([])
  const [autorizantes, setAutorizantes] = useState<Autorizante[]>([])
  const [reglaSeguro, setReglaSeguro] = useState(true)
  const [reglaOrden, setReglaOrden] = useState(true)
  const [reglaCaja, setReglaCaja] = useState(true)
  const [estadoCaja, setEstadoCaja] = useState<CajaDia['estado'] | null>(null)
  const [abriendoCaja, setAbriendoCaja] = useState(false)
  const [devoluciones, setDevoluciones] = useState<Devolucion[]>([])
  const [seleccion, setSeleccion] = useState<Record<number, string>>({}) // cargo_id -> monto a pagar
  const [foco, setFoco] = useState(0)
  const [descuento, setDescuento] = useState<Descuento | null>(null)
  const [pagos, setPagos] = useState<Pago[]>([])
  const [fechaCobro, setFechaCobro] = useState<FechaCobro | null>(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState(state?.recienCreado ? 'Socio registrado: se generaron el seguro y las cuotas desde el mes de ingreso.' : '')
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [mesCuota, setMesCuota] = useState<string | null>(null)   // formulario «Generar cuota» abierto
  const [anulando, setAnulando] = useState<{ id: number; total: number } | null>(null)
  const cobrador = puede('SECRETARIO', 'ADMIN')

  const cargar = useCallback(async () => {
    try {
      setEc(await api<EstadoCuenta>(`/socios/${socioId}/estado-cuenta`))
    } catch (e) { setError((e as Error).message) }
  }, [socioId])

  useEffect(() => {
    cargar()
    api<MetodoPago[]>('/metodos-pago').then((m) => { setMetodos(m); setPagos([{ metodoId: String(m[0]?.id ?? ''), monto: '' }]) })
    api<{ seguro_antes_que_cuota: boolean; cuotas_en_orden: boolean; caja_exige_apertura: boolean }>('/configuracion')
      .then((c) => { setReglaSeguro(c.seguro_antes_que_cuota); setReglaOrden(c.cuotas_en_orden); setReglaCaja(c.caja_exige_apertura) }).catch(() => {})
    if (cobrador) api<Autorizante[]>('/usuarios/autorizantes').then(setAutorizantes).catch(() => {})
    if (cobrador) api<CajaDia>('/caja').then((c) => setEstadoCaja(c.estado)).catch(() => {})
    api<Devolucion[]>(`/caja/devoluciones/${socioId}`).then(setDevoluciones).catch(() => {})
  }, [cargar, cobrador, socioId])

  const pendientes = useMemo(() => ec?.pendientes ?? [], [ec])
  const lineas = useMemo(() => pendientes.filter((c) => c.id in seleccion)
    .map((c) => ({ cargo: c, monto: Math.min(centavos(Number(seleccion[c.id]) || 0), c.saldo) }))
    .filter((l) => l.monto > 0), [pendientes, seleccion])

  // RN-11: la cuota social requiere el seguro pagado (si va en cuotas, alcanza la primera)
  const primerSeguro = useMemo(() => (ec?.cargos ?? []).filter((c) => c.tipo === 'SEGURO' && c.estado !== 'ANULADO')
    .sort((a, b) => a.id - b.id)[0], [ec])
  const bloqueoSeguro = useMemo(() => {
    if (!reglaSeguro || !primerSeguro || primerSeguro.estado === 'PAGADO') return null
    if (!lineas.some((l) => l.cargo.tipo === 'CUOTA')) return null
    const incluido = lineas.find((l) => l.cargo.id === primerSeguro.id)
    if (incluido && incluido.monto >= primerSeguro.saldo) return null
    return `Para cobrar la cuota social primero hay que cobrar «${primerSeguro.detalle}» completo.`
  }, [reglaSeguro, primerSeguro, lineas])

  // RN-20: las cuotas se cobran en orden: las de meses anteriores, pagadas, anuladas o completas en este cobro
  const cuotasAnteriores = useMemo(() => {
    if (!reglaOrden) return []
    const cuotas = lineas.filter((l) => l.cargo.tipo === 'CUOTA' && l.cargo.periodo)
    if (cuotas.length === 0) return []
    const ultima = cuotas.map((l) => l.cargo.periodo!).sort().at(-1)!
    return pendientes.filter((c) => c.tipo === 'CUOTA' && c.periodo && c.periodo < ultima)
      .filter((c) => !lineas.some((l) => l.cargo.id === c.id && l.monto >= c.saldo))
  }, [reglaOrden, lineas, pendientes])
  const bloqueoOrden = cuotasAnteriores.length > 0
    ? `Las cuotas se cobran en orden: antes hay que cobrar completa o anular «${cuotasAnteriores[0].detalle}»${cuotasAnteriores.length > 1 ? ` (y ${cuotasAnteriores.length - 1} más)` : ''}.`
    : null
  const bloqueo = bloqueoSeguro ?? bloqueoOrden

  const alternar = (c: Cargo) => setSeleccion((s) => {
    const n = { ...s }
    if (c.id in n) delete n[c.id]
    else n[c.id] = String(c.saldo)
    return n
  })

  const { total } = calcularTotales(lineas, descuento)
  const montos = montosDePago(pagos, total)

  const pedirConfirmacion = useCallback(() => {
    if (lineas.length > 0 && !bloqueo && !enviando && !problemaFecha(fechaCobro)) setConfirmando(true)
  }, [lineas, bloqueo, enviando, fechaCobro])

  // Caja diaria: el efectivo de hoy entra en la caja de hoy, que tiene que estar abierta
  const conEfectivo = pagos.some((x, i) => montos[i] > 0 && metodos.find((m) => String(m.id) === x.metodoId)?.es_efectivo)
  const cajaDeHoy = !fechaCobro && conEfectivo

  const cobrar = async () => {
    if (!ec) return
    if (cajaDeHoy && reglaCaja && estadoCaja === 'SIN_ABRIR') { setConfirmando(false); setAbriendoCaja(true); return }
    const body = {
      socio_id: ec.socio.id,
      lineas: lineas.map((l) => ({
        cargo_id: l.cargo.id,
        monto_nominal: l.monto < l.cargo.saldo ? l.monto : undefined,
        ...(descuento ? { descuento_pct: descuento.pct, motivo_descuento: descuento.motivo, autorizado_por: Number(descuento.autorizadoPor) } : {}),
      })),
      pagos: pagos.map((x, i) => ({ metodo_pago_id: Number(x.metodoId), monto: montos[i] })).filter((x) => x.monto > 0),
      ...(fechaCobro ? { fecha_hora: `${fechaCobro.fecha}T${fechaCobro.hora}:00`, motivo_fecha: fechaCobro.motivo } : {}),
    }
    setEnviando(true)
    setError('')
    try {
      const comp = await api<Comprobante>('/cobros', { method: 'POST', body })
      navegar(`/comprobante/${comp.cobro_id}`)
    } catch (e) {
      const msg = (e as Error).message
      if (msg.includes('caja de hoy no está abierta')) { setEstadoCaja('SIN_ABRIR'); setAbriendoCaja(true) } else setError(msg)
      setConfirmando(false)
    } finally {
      setEnviando(false)
    }
  }

  // Atajos: ↑↓ mueven el foco, espacio marca, Ctrl+Enter pide confirmación, Esc vuelve a la búsqueda
  useEffect(() => {
    if (confirmando || anulando || abriendoCaja) return
    const onKey = (e: KeyboardEvent) => {
      const enCuerpo = (e.target as HTMLElement | null)?.tagName === 'BODY'
      if (e.key === 'Enter' && (e.ctrlKey || enCuerpo)) { e.preventDefault(); pedirConfirmacion(); return }
      if (escribiendo(e)) return
      if (e.key === 'ArrowDown') { e.preventDefault(); setFoco((f) => Math.min(f + 1, pendientes.length - 1)) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setFoco((f) => Math.max(f - 1, 0)) }
      else if (e.key === ' ' && pendientes[foco] && cobrador) { e.preventDefault(); alternar(pendientes[foco]) }
      else if (e.key === 'Escape') navegar('/socios')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pendientes, foco, confirmando, anulando, abriendoCaja, pedirConfirmacion, navegar, cobrador])

  /** Genera la cuota de un mes: adelantada o para reponer una cuota anulada. */
  const generarCuota = async () => {
    if (!ec || !mesCuota) return
    try {
      const c = await api<Cargo>('/cargos/cuota-adelantada', { method: 'POST', body: { socio_id: ec.socio.id, periodo: mesCuota } })
      await cargar()
      setMesCuota(null)
      if (c.estado === 'PENDIENTE' || c.estado === 'PARCIAL') setSeleccion((s) => ({ ...s, [c.id]: String(c.saldo) }))
      setAviso(c.estado === 'PAGADO' ? `La ${c.detalle.toLowerCase()} ya estaba paga.` : `Se generó la ${c.detalle.toLowerCase()}.`)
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

  // En el celular el recibo queda debajo de los cargos: mientras el botón COBRAR no se ve, una barra abajo muestra el total
  const [cobrarVisible, setCobrarVisible] = useState(true)
  const hayRecibo = !!ec && cobrador
  useEffect(() => {
    const boton = hayRecibo ? document.querySelector('.recibo .btn-cobrar') : null
    if (!boton) return
    const observador = new IntersectionObserver((e) => setCobrarVisible(e[0].isIntersecting))
    observador.observe(boton)
    return () => observador.disconnect()
  }, [hayRecibo])

  if (!ec) return <section className="pagina">{error ? <div className="error">{error}</div> : <p className="vacio">Cargando…</p>}</section>
  const s = ec.socio
  const seguro = estadoSeguro(ec.seguro_pagadas, ec.seguro_cuotas)
  const nombreMetodo = (id: string) => metodos.find((m) => String(m.id) === id)?.nombre ?? ''

  return (
    <section className="pagina cobro">
      <div className="cobro-izq">
        <article className="carnet-grande">
          <header>
            <span>SOCIO</span>
            <strong>Nº {String(s.numero_socio).padStart(4, '0')}</strong>
          </header>
          <div className="carnet-grande-cuerpo">
            <div className="avatar">{iniciales(s.nombre, s.apellido)}</div>
            <div className="carnet-grande-datos">
              <h2>{s.apellido.toUpperCase()}, {s.nombre}</h2>
              <p>DNI {dni(s.dni)} · {s.categoria.nombre} · Arancel {s.arancel.nombre} · Seguro {s.modalidad_seguro === 'UNICO' ? 'pago único' : 'en cuotas'}</p>
              <p>{s.fecha_nacimiento ? `Nacimiento ${fecha(s.fecha_nacimiento)} · ${edad(s.fecha_nacimiento)} años` : 'Sin fecha de nacimiento cargada'}</p>
              <p>{s.adulto_nombre ? `Adulto: ${s.adulto_nombre}` : 'Sin adulto responsable cargado'}{s.adulto_telefono ? ` · ${s.adulto_telefono}` : ''}</p>
            </div>
            <button className="carnet-editar fijo" onClick={() => navegar(`/socios/${s.id}`)} title="Ver / editar ficha">✎</button>
          </div>
          <div className="carnet-grande-temporada">
            <div className="fila-entre">
              <span className="etiqueta-display">TEMPORADA {ec.anio}</span>
              <span className="badges">
                {seguro && <span className={`badge seguro-${seguro.clase}`}>{seguro.texto}</span>}
                {!s.activo && <span className="badge gris">DE BAJA</span>}
              </span>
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
          {pendientes.length === 0 && <li className="vacio">No tiene cargos pendientes.</li>}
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
                {cobrador && c.estado === 'PENDIENTE'
                  ? <button className="enlace rojo" onClick={() => anular(c)} title="Anular cargo (por ejemplo, por lesión)">Anular</button>
                  : <span />}
              </li>
            )
          })}
        </ul>
        {cobrador && (
          <div className="botonera">
            {mesCuota === null ? (
              <button className="btn-pildora" onClick={() => setMesCuota(siguientePeriodo(ec.cargos))}
                title="Cuota adelantada o para reponer una cuota anulada">+ Generar cuota</button>
            ) : (
              <div className="generar-cuota"
                onKeyDown={(e) => { if (e.key === 'Enter') generarCuota(); if (e.key === 'Escape') setMesCuota(null) }}>
                <label>Cuota de
                  <CampoMes value={mesCuota} autoFocus onChange={setMesCuota} />
                </label>
                <button className="btn-principal" onClick={generarCuota}>GENERAR</button>
                <button className="enlace" onClick={() => setMesCuota(null)}>Cancelar</button>
              </div>
            )}
          </div>
        )}
        {ec.cobros.length > 0 && (
          <details className="historial">
            <summary>Últimos cobros ({ec.cobros.length})</summary>
            <div className="desliza">
            <table className="tabla-historial">
              <thead>
                <tr><th>Comprobante</th><th>Fecha y hora</th><th>Concepto</th><th className="derecha">Importe</th><th>Estado</th><th aria-label="Acciones" /></tr>
              </thead>
              <tbody>
                {ec.cobros.map((c) => (
                  <tr key={c.id} className={c.estado === 'ANULADO' ? 'anulado' : ''}>
                    <td><button className="enlace" onClick={() => navegar(`/comprobante/${c.id}`)}>Nº {String(c.id).padStart(8, '0')}</button></td>
                    <td>{fechaHora(c.fecha_hora)}</td>
                    <td title={`Cobró: ${c.usuario}`}>{c.conceptos}</td>
                    <td className="derecha importe">{dinero(c.monto_total)}</td>
                    <td>{c.estado === 'ANULADO' ? <span className="badge gris">ANULADO</span> : <span className="badge ok">VIGENTE</span>}</td>
                    <td>{cobrador && c.estado === 'VIGENTE' &&
                      <button className="enlace rojo" onClick={() => setAnulando({ id: c.id, total: c.monto_total })}>Anular</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </details>
        )}
        {devoluciones.length > 0 && (
          <details className="historial">
            <summary>Devoluciones ({devoluciones.length})</summary>
            <div className="desliza">
            <table className="tabla-historial">
              <thead><tr><th>Fecha y hora</th><th>Motivo</th><th className="derecha">Importe</th><th>Estado</th></tr></thead>
              <tbody>
                {devoluciones.map((d) => (
                  <tr key={d.id} className={d.estado === 'ANULADO' ? 'anulado' : ''}>
                    <td>{fechaHora(d.fecha_hora)}</td><td title={d.usuario ? `Cargó: ${d.usuario}` : undefined}>{d.detalle}</td>
                    <td className="derecha importe">{dinero(d.monto)}</td>
                    <td>{d.estado === 'ANULADO' ? <span className="badge gris">ANULADA</span> : <span className="badge ok">VIGENTE</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </details>
        )}
      </div>

      {cobrador ? (
        <Recibo socio={s} lineas={lineas} descuento={descuento} setDescuento={setDescuento} pagos={pagos} setPagos={setPagos}
          fechaCobro={fechaCobro} setFechaCobro={setFechaCobro}
          metodos={metodos} autorizantes={autorizantes} bloqueo={bloqueo}
          onResolverBloqueo={bloqueoSeguro ? (primerSeguro ? () => setSeleccion((x) => ({ ...x, [primerSeguro.id]: String(primerSeguro.saldo) })) : undefined)
            : () => setSeleccion((x) => ({ ...x, ...Object.fromEntries(cuotasAnteriores.map((c) => [c.id, String(c.saldo)])) }))}
          textoResolver={bloqueoSeguro ? 'Agregar el seguro' : cuotasAnteriores.length > 1 ? 'Agregar las anteriores' : 'Agregar la anterior'}
          onCobrar={pedirConfirmacion} enviando={enviando} error={error} />
      ) : (
        <aside className="recibo"><div className="recibo-papel"><p className="recibo-vacio">Tu rol permite consultar el estado de cuenta, pero no registrar cobros.</p></div></aside>
      )}

      {cobrador && lineas.length > 0 && !cobrarVisible && (
        <div className="cobro-flotante no-imprimir">
          <span><small>{lineas.length} cargo{lineas.length === 1 ? '' : 's'}</small><strong>{dinero(total)}</strong></span>
          <button className="btn-principal" onClick={() => document.querySelector('.recibo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            IR A COBRAR ↓</button>
        </div>
      )}
      {abriendoCaja && (
        <AbrirCaja explicacion="Para cobrar en efectivo, primero abrí la caja de hoy con el fondo con que arranca. Después sigue el cobro."
          onCancelar={() => setAbriendoCaja(false)}
          onListo={(c) => { setEstadoCaja(c.estado); setAbriendoCaja(false); setConfirmando(true) }} />
      )}
      {anulando && (
        <AnularCobro cobroId={anulando.id} total={anulando.total} onCancelar={() => setAnulando(null)}
          onListo={() => { setAnulando(null); setSeleccion({}); cargar(); setAviso('Cobro anulado: los cargos volvieron a quedar pendientes.') }} />
      )}
      {confirmando && (
        <Confirmacion titulo="¿Confirmás el cobro?" textoConfirmar="CONFIRMAR COBRO" ocupado={enviando}
          onConfirmar={cobrar} onCancelar={() => setConfirmando(false)}>
          <p><strong>{s.apellido.toUpperCase()}, {s.nombre}</strong> · Nº {String(s.numero_socio).padStart(4, '0')}</p>
          <ul className="modal-lista">
            {lineas.map((l) => <li key={l.cargo.id}><span>{l.cargo.detalle}</span><span>{dinero(l.monto)}</span></li>)}
            {descuento && <li><span>Descuento {descuento.pct}%</span><span>-{dinero(calcularTotales(lineas, descuento).descuento)}</span></li>}
          </ul>
          <p className="modal-total"><span>Total</span><strong>{dinero(total)}</strong></p>
          <p className="suave">{pagos.map((x, i) => montos[i] > 0 ? `${nombreMetodo(x.metodoId)} ${dinero(montos[i])}` : '').filter(Boolean).join(' · ')}</p>
          {cajaDeHoy && estadoCaja === 'CERRADA' && <p className="aviso-regla">La caja de hoy ya está cerrada: este cobro en efectivo se suma y cambia su arqueo (queda como cambio posterior al cierre).</p>}
          {cajaDeHoy && reglaCaja && estadoCaja === 'SIN_ABRIR' && <p className="aviso-regla">La caja de hoy todavía no está abierta: al confirmar se pide el fondo inicial.</p>}
          {fechaCobro && <p className="aviso-regla">Se registra con fecha <strong>{fechaHora(new Date(`${fechaCobro.fecha}T${fechaCobro.hora}`))}</strong> · {fechaCobro.motivo}</p>}
        </Confirmacion>
      )}
    </section>
  )
}

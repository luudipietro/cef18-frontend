import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { CuotaLiquidada, Liquidacion as TLiquidacion } from '../api/tipos'
import escudo from '../assets/escudo-negro.png'
import { Confirmacion } from '../components/Confirmacion'
import { ESTADO_LIQ, dinero2, escribiendo, fecha, fechaHora, nombrePeriodo } from '../utils/formato'

type Dialogo = 'cerrar' | 'anular' | null

/** Planilla A4 de una categoría con los socios cuyas cuotas entran en la liquidación (solo al imprimir). */
function SociosCategoria({ l, c, cuotas }: { l: TLiquidacion; c: { categoria: string; profesores: string[] }; cuotas: CuotaLiquidada[] }) {
  const total = cuotas.reduce((s, q) => s + q.importe, 0)
  return (
    <article className={`comprobante planilla planilla-socios${l.estado === 'ANULADA' ? ' anulado' : ''}`}>
      {l.estado === 'BORRADOR' && <div className="sello-anulado sello-borrador" aria-hidden>BORRADOR</div>}
      <header>
        <img src={escudo} alt="" />
        <div className="comp-club">
          <h2>Club Educador de Fútbol 18</h2>
          <p>Liquidación de {nombrePeriodo(l.periodo)} · {ESTADO_LIQ[l.estado].texto}</p>
          <p>Cuotas cobradas del {fecha(l.fecha_desde)} al {fecha(l.fecha_hasta)}</p>
        </div>
        <div className="comp-numero">
          <h1>{c.categoria.toUpperCase()}</h1>
          <p>{cuotas.length} cuota{cuotas.length === 1 ? '' : 's'}</p>
        </div>
      </header>
      <p className="planilla-profes">{c.profesores.length ? `Profesores: ${c.profesores.join(' · ')}` : 'Sin profesor asignado'}</p>
      <table className="comp-tabla">
        <thead><tr><th>Socio</th><th>Tipo de cuota</th><th>Mes</th><th>Cobrado</th><th>Pagada el</th><th>Al profesor</th></tr></thead>
        <tbody>
          {cuotas.map((q) => (
            <tr key={q.cargo_id}>
              <td>{q.socio}</td><td>{q.arancel}</td><td>{nombrePeriodo(q.periodo)}</td>
              <td className="mono">{dinero2(q.cobrado)}{q.cobrado < q.valor ? ' *' : ''}</td>
              <td className="mono">{fecha(q.fecha_ultimo_cobro)}</td>
              <td className="mono">{dinero2(q.importe)}</td>
            </tr>
          ))}
          <tr className="subtotal"><td colSpan={5}>Total {c.categoria}</td><td className="mono">{dinero2(total)}</td></tr>
        </tbody>
      </table>
      {cuotas.some((q) => q.cobrado < q.valor) && <p className="suave">* Cuota cobrada con descuento: al profesor le corresponde en proporción a lo cobrado.</p>}
    </article>
  )
}

/** Detalle de una liquidación: por categoría y tipo de cuota, imprimible en blanco y negro. */
export function Liquidacion() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [l, setL] = useState<TLiquidacion | null>(null)
  const [cuotas, setCuotas] = useState<CuotaLiquidada[] | null>(null)
  const [verLista, setVerLista] = useState(false)
  const [imprimir, setImprimir] = useState<number | 'todas' | null>(null)
  const refCuotas = useRef<HTMLDivElement>(null)
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => { api<TLiquidacion>(`/liquidaciones/${id}`).then(setL).catch((e) => setError(e.message)) }, [id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogo || escribiendo(e) || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') navegar('/profes')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navegar, dialogo])

  const accion = async (ruta: string, mensaje: string, body?: unknown) => {
    setError('')
    setOcupado(true)
    try {
      const nueva = await api<TLiquidacion>(`/liquidaciones/${id}/${ruta}`, { method: 'POST', body })
      setL(nueva)
      setCuotas(null)
      setVerLista(false)
      setAviso(mensaje)
      setDialogo(null)
    } catch (e) { setError((e as Error).message); setDialogo(null) } finally { setOcupado(false) }
  }

  const cargarCuotas = async () => {
    if (cuotas) return true
    try { setCuotas(await api<CuotaLiquidada[]>(`/liquidaciones/${id}/cuotas`)); return true }
    catch (e) { setError((e as Error).message); return false }
  }
  // La lista queda debajo de la planilla: al abrirla se baja hasta ella (antes parecía que el botón no hacía nada).
  const verCuotas = async () => {
    if (verLista) { setVerLista(false); return }
    if (await cargarCuotas()) setVerLista(true)
  }
  useEffect(() => {
    if (verLista && cuotas) refCuotas.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [verLista, cuotas])

  // Imprimir (o guardar como PDF) los socios de una categoría, o de todas, una por hoja.
  const imprimirSocios = async (cat: number | 'todas') => { if (await cargarCuotas()) setImprimir(cat) }
  useEffect(() => {
    if (imprimir === null) return
    const fin = () => setImprimir(null)
    window.addEventListener('afterprint', fin)
    const t = window.setTimeout(() => window.print(), 80)
    return () => { window.clearTimeout(t); window.removeEventListener('afterprint', fin) }
  }, [imprimir])

  if (!l) return <section className="pagina">{error ? <div className="error">{error}</div> : <p className="vacio">Cargando…</p>}</section>
  const borrador = l.estado === 'BORRADOR'
  const anulada = l.estado === 'ANULADA'
  const hayDescuentos = l.categorias.some((c) => c.descuento > 0)
  const bruto = l.categorias.reduce((s, c) => s + c.importe_bruto, 0)
  // Categorías de la lista de cuotas: las de la planilla y, en un borrador sin recalcular, las que se sumaron después.
  const catCuotas: { categoria_id: number; categoria: string; profesores: string[] }[] = []
  for (const q of cuotas ?? []) {
    if (catCuotas.some((x) => x.categoria_id === q.categoria_id)) continue
    const c = l.categorias.find((x) => x.categoria_id === q.categoria_id)
    catCuotas.push({ categoria_id: q.categoria_id, categoria: q.categoria, profesores: c?.profesores ?? [] })
  }

  return (
    <section className={`pagina comprobante-pagina${imprimir !== null ? ' imprimiendo-socios' : ''}`}>
      <div className="acciones no-imprimir">
        <span className={`titulo-liq${anulada ? ' rojo' : ''}`}>Liquidación {nombrePeriodo(l.periodo)}</span>
        <button className="btn-secundario" onClick={() => navegar('/profes')}>Volver <kbd>Esc</kbd></button>
        {!anulada && <button className="btn-secundario" onClick={verCuotas}>{verLista ? 'Ocultar cuotas' : 'Ver cuotas'}</button>}
        {!anulada && l.categorias.length > 0 && <button className="btn-secundario" onClick={() => imprimirSocios('todas')}
          title="Una hoja por categoría con los socios cuyas cuotas entran en la liquidación">Socios por categoría (PDF)</button>}
        {borrador && <button className="btn-secundario" disabled={ocupado} onClick={() => accion('recalcular', 'Borrador recalculado.')}>Recalcular</button>}
        {!anulada && <button className="btn-secundario peligro" onClick={() => { setMotivo(''); setDialogo('anular') }}>Anular</button>}
        <button className="btn-secundario" onClick={() => window.print()}>Imprimir <kbd>Ctrl P</kbd></button>
        {borrador && <button className="btn-principal" onClick={() => setDialogo('cerrar')}>CERRAR LIQUIDACIÓN</button>}
      </div>
      {aviso && <div className="aviso no-imprimir" role="status">{aviso} <button className="enlace" onClick={() => setAviso('')}>✕</button></div>}
      {error && <div className="error no-imprimir" role="alert">{error}</div>}
      {anulada && (
        <div className="aviso-anulado no-imprimir">
          Anulada el {fechaHora(l.fecha_anulacion!)} por {l.anulada_por}. Motivo: {l.motivo_anulacion}. Sus cuotas quedaron
          libres para la próxima liquidación.
        </div>
      )}
      {l.advertencias.length > 0 && !anulada && (
        <ul className="advertencias no-imprimir">{l.advertencias.map((a) => <li key={a}>{a}</li>)}</ul>
      )}

      {/* En el celular: una tarjeta por categoría en lugar de la hoja (la hoja sigue siendo la que se imprime) */}
      <div className="liq-movil no-imprimir">
        <div className={`liq-tarjeta liq-resumen${anulada ? ' anulada' : ''}`}>
          <div className="liq-cabeza">
            <strong>{nombrePeriodo(l.periodo).toUpperCase()}</strong>
            <span className={`badge ${ESTADO_LIQ[l.estado].clase}`}>{ESTADO_LIQ[l.estado].texto}</span>
          </div>
          <p className="suave">Cuotas cobradas del {fecha(l.fecha_desde)} al {fecha(l.fecha_hasta)} · {l.cantidad_cuotas} cuotas</p>
          <div className="liq-monto"><span>Total</span><strong>$ {dinero2(l.total)}</strong></div>
          {l.adelantos.length > 0 && <>
            <div className="liq-monto"><span>Adelantos</span><strong>− $ {dinero2(l.total_adelantos)}</strong></div>
            <div className="liq-monto liq-neto"><span>Neto a pagar</span><strong>$ {dinero2(l.neto)}</strong></div>
          </>}
        </div>
        {l.categorias.length === 0 && <p className="vacio">No hay cuotas pagadas para liquidar hasta el día de cierre.</p>}
        {l.categorias.map((c) => (
          <div key={c.categoria_id} className="liq-tarjeta">
            <div className="liq-cabeza">
              <strong>{c.categoria}</strong>
              <strong className="mono">$ {dinero2(c.importe)}</strong>
            </div>
            <p className={c.profesores.length ? 'suave' : 'rojo'}>
              {c.profesores.length ? c.profesores.join(' · ') : 'Sin profesor asignado'}
            </p>
            <ul className="liq-lineas">
              {c.lineas.map((x) => (
                <li key={x.arancel_id}>
                  <span>{x.arancel}</span>
                  <span className="mono suave">{x.cantidad_cuotas} × {dinero2(x.monto_unitario)}</span>
                  <span className="mono">{dinero2(x.importe)}</span>
                  {x.descuento > 0 && <small className="suave">Bruto {dinero2(x.importe_bruto)} − descuentos {dinero2(x.descuento)}</small>}
                </li>
              ))}
            </ul>
            <p className="suave liq-pie-cat">{c.cantidad_cuotas} cuota{c.cantidad_cuotas === 1 ? '' : 's'}</p>
          </div>
        ))}
        {l.adelantos.length > 0 && (
          <div className="liq-tarjeta">
            <div className="liq-cabeza">
              <strong>Adelantos a descontar</strong>
              <strong className="mono">− $ {dinero2(l.total_adelantos)}</strong>
            </div>
            <p className="suave">{l.estado === 'CERRADA' ? 'Descontados en esta liquidación' : 'Entregados por caja hasta el día de cierre'}</p>
            <ul className="liq-lineas">
              {l.adelantos.map((a) => (
                <li key={a.id}>
                  <span>{a.profesor}</span>
                  <span className="suave">{fecha(a.fecha_hora)}</span>
                  <span className="mono">− {dinero2(a.monto)}</span>
                  {a.detalle && <small className="suave">{a.detalle}</small>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="liq-datos suave">
          {hayDescuentos && <p>Sin descuentos sería $ {dinero2(bruto)}. Cada cuota con descuento se paga en proporción a lo cobrado.</p>}
          <p>Generada por {l.generada_por} el {fechaHora(l.fecha_generacion)}</p>
          {l.cerrada_por && <p>Cerrada por {l.cerrada_por} el {fechaHora(l.fecha_cierre!)}</p>}
        </div>
      </div>

      <article className={`comprobante planilla liq-papel${anulada ? ' anulado' : ''}`}>
        {anulada && <div className="sello-anulado" aria-hidden>ANULADA</div>}
        {borrador && <div className="sello-anulado sello-borrador" aria-hidden>BORRADOR</div>}
        <header>
          <img src={escudo} alt="" />
          <div className="comp-club">
            <h2>Club Educador de Fútbol 18</h2>
            <p>Liquidación del pago a profesores</p>
            <p>Cuotas cobradas del {fecha(l.fecha_desde)} al {fecha(l.fecha_hasta)}</p>
          </div>
          <div className="comp-numero">
            <h1>{nombrePeriodo(l.periodo).toUpperCase()}</h1>
            <p>{ESTADO_LIQ[l.estado].texto}</p>
            <p>{l.cantidad_cuotas} cuotas</p>
          </div>
        </header>

        {l.categorias.length === 0 && <p className="vacio">No hay cuotas pagadas para liquidar hasta el día de cierre.</p>}
        {l.categorias.map((c) => (
          <section key={c.categoria_id} className="planilla-categoria">
            <div className="planilla-cat-titulo">
              <h3>{c.categoria}</h3>
              <span>{c.profesores.length ? `Profesores: ${c.profesores.join(' · ')}` : 'Sin profesor asignado'}</span>
            </div>
            <table className="comp-tabla">
              <thead>
                <tr><th>Tipo de cuota</th><th>Cuotas</th><th>Monto por cuota</th>
                  {hayDescuentos && <><th>Bruto</th><th>Descuentos</th></>}<th>Importe</th></tr>
              </thead>
              <tbody>
                {c.lineas.map((x) => (
                  <tr key={x.arancel_id}>
                    <td>{x.arancel}</td><td className="mono">{x.cantidad_cuotas}</td>
                    <td className="mono">{dinero2(x.monto_unitario)}</td>
                    {hayDescuentos && <><td className="mono">{dinero2(x.importe_bruto)}</td>
                      <td className="mono">{x.descuento > 0 ? `− ${dinero2(x.descuento)}` : '—'}</td></>}
                    <td className="mono">{dinero2(x.importe)}</td>
                  </tr>
                ))}
                <tr className="subtotal">
                  <td>Total {c.categoria}</td><td className="mono">{c.cantidad_cuotas}</td><td />
                  {hayDescuentos && <><td className="mono">{dinero2(c.importe_bruto)}</td>
                    <td className="mono">{c.descuento > 0 ? `− ${dinero2(c.descuento)}` : '—'}</td></>}
                  <td className="mono">{dinero2(c.importe)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        ))}

        <div className="comp-pie">
          <div>
            {hayDescuentos && <p className="suave">Sin descuentos sería $ {dinero2(bruto)}. Cada cuota con descuento se paga
              en proporción a lo cobrado.</p>}
            <p className="suave">Generada por {l.generada_por} el {fechaHora(l.fecha_generacion)}</p>
            {l.cerrada_por && <p className="suave">Cerrada por {l.cerrada_por} el {fechaHora(l.fecha_cierre!)}</p>}
          </div>
          <div className="comp-total"><span>TOTAL</span><strong>$ {dinero2(l.total)}</strong></div>
        </div>

        {l.adelantos.length > 0 && (
          <section className="planilla-categoria">
            <div className="planilla-cat-titulo">
              <h3>Adelantos a descontar</h3>
              <span>{l.estado === 'CERRADA' ? 'Descontados en esta liquidación' : 'Entregados por caja hasta el día de cierre'}</span>
            </div>
            <table className="comp-tabla">
              <thead><tr><th>Fecha</th><th>Profesor</th><th>Detalle</th><th>Importe</th></tr></thead>
              <tbody>
                {l.adelantos.map((a) => (
                  <tr key={a.id}><td>{fecha(a.fecha_hora)}</td><td>{a.profesor}</td><td>{a.detalle ?? ''}</td>
                    <td className="mono">− {dinero2(a.monto)}</td></tr>
                ))}
                <tr className="subtotal"><td colSpan={3}>Total de adelantos</td><td className="mono">− {dinero2(l.total_adelantos)}</td></tr>
              </tbody>
            </table>
            <div className="comp-pie">
              <div />
              <div className="comp-total"><span>NETO A PAGAR</span><strong>$ {dinero2(l.neto)}</strong></div>
            </div>
          </section>
        )}
      </article>

      {verLista && cuotas && (
        <div className="no-imprimir planilla-cuotas" ref={refCuotas}>
          <h2 className="subtitulo">Cuotas incluidas <small>{cuotas.length} · {borrador ? 'las que entran si se cierra hoy' : 'marcadas en esta liquidación'}</small></h2>
          {cuotas.length === 0 && <p className="vacio">No hay cuotas en esta liquidación.</p>}
          {borrador && Math.abs(cuotas.reduce((t, q) => t + q.importe, 0) - l.total) > 0.005 && (
            <div className="aviso-regla">Hay cobros registrados después de generar el borrador: la lista ya los incluye,
              pero la planilla de arriba no. Elegí «Recalcular» para actualizarla.</div>
          )}
          {catCuotas.map((c) => {
            const deCat = cuotas.filter((q) => q.categoria_id === c.categoria_id)
            if (!deCat.length) return null
            const importe = deCat.reduce((t, q) => t + q.importe, 0)
            return (
              <section key={c.categoria_id} className="cuotas-categoria">
                <div className="cuotas-cat-titulo">
                  <h3>{c.categoria} <small>{deCat.length} cuota{deCat.length === 1 ? '' : 's'} · $ {dinero2(importe)}</small></h3>
                  <button className="btn-secundario" onClick={() => imprimirSocios(c.categoria_id)}>Imprimir / PDF</button>
                </div>
                <div className="desliza">
                  <table className="tabla-historial">
                  <thead>
                    <tr><th>Socio</th><th>Tipo de cuota</th><th>Mes</th><th className="derecha">Valor</th>
                      <th className="derecha">Cobrado</th><th>Último cobro</th><th className="derecha">Al profesor</th></tr>
                  </thead>
                  <tbody>
                    {deCat.map((q) => (
                      <tr key={q.cargo_id}>
                        <td>{q.socio} <span className="suave">· Nº {String(q.numero_socio).padStart(4, '0')}</span></td>
                        <td>{q.arancel}</td><td>{nombrePeriodo(q.periodo)}</td>
                        <td className="derecha mono">{dinero2(q.valor)}</td>
                        <td className={`derecha mono${q.cobrado < q.valor ? ' rojo' : ''}`}>{dinero2(q.cobrado)}</td>
                        <td>{fecha(q.fecha_ultimo_cobro)}</td>
                        <td className="derecha importe">{dinero2(q.importe)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </section>
            )
          })}
        </div>
      )}

      {imprimir !== null && cuotas && (
        <div className="solo-imprimir">
          {catCuotas.filter((c) => imprimir === 'todas' || c.categoria_id === imprimir).map((c) => (
            <SociosCategoria key={c.categoria_id} l={l} c={c} cuotas={cuotas.filter((q) => q.categoria_id === c.categoria_id)} />
          ))}
        </div>
      )}

      {dialogo === 'cerrar' && (
        <Confirmacion titulo={`¿Cerrar la liquidación de ${nombrePeriodo(l.periodo)}?`} textoConfirmar="CERRAR" ocupado={ocupado}
          onConfirmar={() => accion('cerrar', 'Liquidación cerrada: sus cuotas no vuelven a liquidarse.')} onCancelar={() => setDialogo(null)}>
          <p>Se recalcula con los cobros registrados hasta ahora y queda fija. Sus cuotas no entran en otra liquidación y sus
            cobros ya no se pueden anular (salvo que antes se anule la liquidación).</p>
          <div className="modal-total"><span>Total</span><strong>$ {dinero2(l.total)}</strong></div>
          {l.adelantos.length > 0 && <>
            <p className="suave">Se descuentan {l.adelantos.length} adelanto{l.adelantos.length > 1 ? 's' : ''} por $ {dinero2(l.total_adelantos)}; quedan marcados y ya no se pueden anular en la caja.</p>
            <div className="modal-total"><span>Neto a pagar</span><strong>$ {dinero2(l.neto)}</strong></div>
          </>}
        </Confirmacion>
      )}
      {dialogo === 'anular' && (
        <Confirmacion titulo={`¿Anular la liquidación de ${nombrePeriodo(l.periodo)}?`} textoConfirmar="ANULAR" peligro
          ocupado={ocupado || motivo.trim().length < 3} enfocarBoton={false}
          onConfirmar={() => accion('anular', 'Liquidación anulada.', { motivo })} onCancelar={() => setDialogo(null)}>
          <p>No se borra: queda registrada como anulada. Sus cuotas vuelven a estar pendientes de liquidar.</p>
          <label className="campo">Motivo
            <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} />
          </label>
        </Confirmacion>
      )}
    </section>
  )
}

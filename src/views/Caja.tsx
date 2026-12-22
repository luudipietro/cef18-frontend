import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { CajaDia, CobroDelDia, ConceptoEgreso, MovimientoCaja, SocioResumen } from '../api/tipos'
import escudo from '../assets/escudo-negro.png'
import { useSesion } from '../auth/AuthContext'
import { AbrirCaja, aImporte, limpiarImporte } from '../components/AbrirCaja'
import { CampoFecha } from '../components/Campos'
import { Confirmacion } from '../components/Confirmacion'
import { dinero, dinero2, fecha, fechaHora, horaLocal, hoyISO, sumarDias } from '../utils/formato'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const diaSemana = (iso: string) => DIAS[new Date(`${iso}T12:00:00`).getDay()]
const firmado = (n: number) => `${n > 0 ? '+ ' : n < 0 ? '− ' : ''}${dinero(Math.abs(n))}`

const CONCEPTOS: { valor: ConceptoEgreso; texto: string; ayuda: string }[] = [
  { valor: 'GASTO', texto: 'Gasto', ayuda: 'Compras del club: pelotas, limpieza, librería…' },
  { valor: 'ADELANTO', texto: 'Adelanto a profesor', ayuda: 'Se descuenta en la próxima liquidación.' },
  { valor: 'DEVOLUCION', texto: 'Devolución', ayuda: 'A un socio. No cambia sus cuotas: para eso se anula el cobro.' },
]

/** Carga de un egreso: concepto, monto, fecha y, según el concepto, el profesor o el socio. */
function NuevoEgreso({ dia, onListo, onCancelar }: { dia: string; onListo: (c: CajaDia) => void; onCancelar: () => void }) {
  const [concepto, setConcepto] = useState<ConceptoEgreso>('GASTO')
  const [monto, setMonto] = useState('')
  const [fechaEgreso, setFechaEgreso] = useState(dia)
  const [detalle, setDetalle] = useState('')
  const [profesores, setProfesores] = useState<{ id: number; nombre: string }[]>([])
  const [profesorId, setProfesorId] = useState('')
  const [q, setQ] = useState('')
  const [socios, setSocios] = useState<SocioResumen[]>([])
  const [socio, setSocio] = useState<SocioResumen | null>(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => { api<{ id: number; nombre: string }[]>('/caja/profesores').then(setProfesores).catch(() => {}) }, [])
  useEffect(() => {
    if (concepto !== 'DEVOLUCION' || socio || q.trim().length < 2) { setSocios([]); return }
    let vigente = true
    const id = setTimeout(() => {
      api<SocioResumen[]>('/socios', { params: { q, activos: false, limite: 8 } }).then((r) => vigente && setSocios(r)).catch(() => {})
    }, 200)
    return () => { vigente = false; clearTimeout(id) }
  }, [q, concepto, socio])

  const guardar = async () => {
    const importe = aImporte(monto)
    if (!(importe > 0)) { setError('Indicá el monto del egreso.'); return }
    if (!fechaEgreso) { setError('Indicá la fecha.'); return }
    if (concepto === 'ADELANTO' && !profesorId) { setError('Elegí el profesor.'); return }
    if (concepto === 'DEVOLUCION' && !socio) { setError('Buscá y elegí el socio.'); return }
    if (concepto !== 'ADELANTO' && detalle.trim().length < 3) {
      setError(concepto === 'GASTO' ? 'Indicá en qué se gastó.' : 'Indicá el motivo de la devolución.'); return
    }
    setOcupado(true)
    setError('')
    try {
      onListo(await api<CajaDia>('/caja/egresos', {
        method: 'POST',
        body: {
          concepto, monto: importe, fecha: fechaEgreso, detalle: detalle.trim() || null,
          profesor_id: concepto === 'ADELANTO' ? Number(profesorId) : null, socio_id: concepto === 'DEVOLUCION' ? socio!.id : null,
        },
      }))
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  const hoy = hoyISO()
  return (
    <Confirmacion titulo="Nuevo egreso" textoConfirmar="GUARDAR EGRESO" onConfirmar={guardar} onCancelar={onCancelar}
      ocupado={ocupado} enfocarBoton={false} ancho>
      <div className="conceptos-egreso" role="radiogroup" aria-label="Concepto">
        {CONCEPTOS.map((c) => (
          <button key={c.valor} type="button" role="radio" aria-checked={concepto === c.valor}
            className={`concepto${concepto === c.valor ? ' activo' : ''}`} onClick={() => setConcepto(c.valor)}>
            <strong>{c.texto}</strong><span>{c.ayuda}</span>
          </button>
        ))}
      </div>
      <div className="form-modal" onKeyDown={(e) => { if (e.key === 'Enter' && !(e.target as HTMLElement).closest('.sugerencias')) { e.preventDefault(); guardar() } }}>
        <label className="campo">Monto ($)
          <input autoFocus inputMode="decimal" value={monto} onChange={(e) => setMonto(limpiarImporte(e.target.value))} />
        </label>
        <label className="campo">Fecha
          <CampoFecha value={fechaEgreso} onChange={setFechaEgreso} max={hoy} required />
        </label>
        {concepto === 'ADELANTO' && (
          <label className="campo ancho-total">Profesor
            <select value={profesorId} onChange={(e) => setProfesorId(e.target.value)}>
              <option value="">Elegir…</option>
              {profesores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
        )}
        {concepto === 'DEVOLUCION' && (
          <div className="campo ancho-total">Socio
            {socio ? (
              <div className="socio-elegido">
                <strong>{socio.apellido.toUpperCase()}, {socio.nombre}</strong> · Nº {String(socio.numero_socio).padStart(4, '0')}
                <button type="button" className="enlace" onClick={() => { setSocio(null); setQ('') }}>Cambiar</button>
              </div>
            ) : (
              <>
                <input value={q} placeholder="Apellido o DNI…" onChange={(e) => setQ(e.target.value)} aria-label="Buscar socio" />
                {socios.length > 0 && (
                  <ul className="sugerencias">
                    {socios.map((s) => (
                      <li key={s.id}><button type="button" onClick={() => setSocio(s)}>
                        {s.apellido.toUpperCase()}, {s.nombre} <span className="suave">· Nº {String(s.numero_socio).padStart(4, '0')} · {s.categoria}</span>
                      </button></li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
        <label className="campo ancho-total">{concepto === 'GASTO' ? 'En qué se gastó' : concepto === 'DEVOLUCION' ? 'Motivo' : 'Detalle (opcional)'}
          <input value={detalle} maxLength={200} onChange={(e) => setDetalle(e.target.value)}
            placeholder={concepto === 'GASTO' ? 'Ej.: 6 pelotas Nº 5' : concepto === 'DEVOLUCION' ? 'Ej.: pagó dos veces la cuota de octubre' : ''} />
        </label>
      </div>
      {fechaEgreso && fechaEgreso !== hoy && (
        <p className="aviso-regla">Se carga en la caja del {fecha(fechaEgreso)} (egreso olvidado). Queda registrado que se cargó hoy y quién lo cargó.</p>
      )}
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

function AnularEgreso({ m, onListo, onCancelar }: { m: MovimientoCaja; onListo: (c: CajaDia) => void; onCancelar: () => void }) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const anular = async () => {
    if (motivo.trim().length < 3) { setError('Indicá el motivo.'); return }
    setOcupado(true)
    try {
      onListo(await api<CajaDia>(`/caja/egresos/${m.id}/anular`, { method: 'POST', body: { motivo } }))
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }
  return (
    <Confirmacion titulo="¿Anular el egreso?" textoConfirmar="ANULAR EGRESO" peligro onConfirmar={anular} onCancelar={onCancelar}
      ocupado={ocupado} enfocarBoton={false}>
      <p>{m.descripcion} por <strong>{dinero(-m.monto)}</strong>.</p>
      <p className="suave">No se borra: queda anulado con el motivo y quién lo anuló. Si estaba mal cargado, cargalo de nuevo.</p>
      <label className="campo">Motivo
        <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); anular() } }} />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

/** Panel de cierre y arqueo: el efectivo contado contra el saldo esperado. */
function Arqueo({ c, onCerrar }: { c: CajaDia; onCerrar: (contado: number, observacion: string) => void }) {
  const [contado, setContado] = useState('')
  const [observacion, setObservacion] = useState('')
  const monto = aImporte(contado)
  const diferencia = monto >= 0 ? Math.round((monto - c.saldo) * 100) / 100 : null
  const falta = diferencia !== null && diferencia !== 0 && observacion.trim().length < 3
  return (
    <div className="arqueo">
      <div className="arqueo-fila"><span>Saldo según sistema</span><strong>{dinero(c.saldo)}</strong></div>
      <label className="arqueo-fila"><span>Efectivo contado</span>
        <input inputMode="decimal" value={contado} placeholder="$" onChange={(e) => setContado(limpiarImporte(e.target.value))} />
      </label>
      <div className="arqueo-fila"><span>Diferencia</span>
        <strong className={diferencia ? (diferencia < 0 ? 'rojo' : 'verde') : ''}>{diferencia === null ? '—' : firmado(diferencia)}</strong>
      </div>
      {diferencia !== null && diferencia !== 0 && (
        <label className="campo">Observación ({diferencia < 0 ? 'falta' : 'sobra'} plata)
          <input value={observacion} maxLength={300} onChange={(e) => setObservacion(e.target.value)} placeholder="Ej.: no se encontró el vuelto de un cobro" />
        </label>
      )}
      <button className="btn-principal" disabled={diferencia === null || falta} onClick={() => onCerrar(monto, observacion)}>CERRAR CAJA</button>
    </div>
  )
}

type OrdenCobros = 'hora' | 'socio' | 'categoria' | 'concepto'
const CLAVE_ORDEN = 'cef18.orden-cobros-caja'
const ORDENES: { valor: OrdenCobros; texto: string }[] = [
  { valor: 'hora', texto: 'Hora' }, { valor: 'socio', texto: 'Socio (A-Z)' },
  { valor: 'categoria', texto: 'Categoría' }, { valor: 'concepto', texto: 'Concepto' },
]
const comparar = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' })

function ordenarCobros(lista: CobroDelDia[], orden: OrdenCobros): CobroDelDia[] {
  const porHora = (a: CobroDelDia, b: CobroDelDia) => comparar(a.fecha_hora, b.fecha_hora) || a.cobro_id - b.cobro_id
  const porSocio = (a: CobroDelDia, b: CobroDelDia) => comparar(a.socio, b.socio) || porHora(a, b)
  const f = {
    hora: porHora,
    socio: porSocio,
    categoria: (a: CobroDelDia, b: CobroDelDia) => ((a.categoria_orden ?? 9999) - (b.categoria_orden ?? 9999)) || comparar(a.categoria, b.categoria) || porSocio(a, b),
    concepto: (a: CobroDelDia, b: CobroDelDia) => comparar(a.concepto_orden, b.concepto_orden) || porSocio(a, b),
  }[orden]
  return [...lista].sort(f)
}

/** Todos los cobros del día, un renglón por concepto, con su forma de pago (como la hoja de pagos del Excel). */
function TablaCobros({ c, orden }: { c: CajaDia; orden: OrdenCobros }) {
  const filas = ordenarCobros(c.cobros, orden)
  const vigentes = c.cobros.filter((x) => x.estado === 'VIGENTE')
  const total = vigentes.reduce((s, x) => s + x.importe, 0)
  const comprobantes = new Set(vigentes.map((x) => x.cobro_id)).size
  return (
    <table className="tabla-historial tabla-cobros-dia">
      <thead>
        <tr><th>Hora</th><th>Comprobante</th><th>Socio</th><th>Categoría</th><th>Concepto</th><th>Forma de pago</th>
          <th className="derecha">Importe</th></tr>
      </thead>
      <tbody>
        {filas.map((x, i) => (
          <tr key={`${x.cobro_id}-${i}`} className={x.estado === 'ANULADO' ? 'anulado tachado' : ''}>
            <td className="mono">{horaLocal(new Date(x.fecha_hora))}</td>
            <td><Link to={`/comprobante/${x.cobro_id}`}>0001-{String(x.cobro_id).padStart(8, '0')}</Link></td>
            <td>{x.socio}</td><td>{x.categoria}</td><td>{x.concepto}</td>
            <td>{x.metodos}{x.estado === 'ANULADO' ? ' · ANULADO' : ''}</td>
            <td className="derecha importe">{dinero2(x.importe)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={6}>Total cobrado · {comprobantes} comprobante{comprobantes === 1 ? '' : 's'}
            {' '}<span className="suave">(efectivo {dinero(c.ingresos)}{c.otros_medios.map((o) => ` · ${o.metodo.toLowerCase()} ${dinero(o.total)}`).join('')})</span></td>
          <td className="derecha importe">{dinero2(total)}</td>
        </tr>
      </tfoot>
    </table>
  )
}

/** Planilla A4 del cierre (solo se ve al imprimir). */
function Planilla({ c, orden }: { c: CajaDia; orden: OrdenCobros }) {
  return (
    <article className="comprobante planilla planilla-caja solo-imprimir">
      <header>
        <img src={escudo} alt="" />
        <div className="comp-club">
          <h2>Club Educador de Fútbol 18</h2>
          <p>Cierre de caja diaria</p>
          {c.abierta_por && <p>Abrió: {c.abierta_por} · {fechaHora(c.fecha_apertura!)}</p>}
        </div>
        <div className="comp-numero">
          <h1>{fecha(c.fecha)}</h1>
          <p>{diaSemana(c.fecha)}</p>
          <p>{c.estado === 'CERRADA' ? 'CERRADA' : c.estado === 'ABIERTA' ? 'ABIERTA (sin cerrar)' : 'SIN ABRIR'}</p>
        </div>
      </header>
      <table className="comp-tabla">
        <thead><tr><th>Hora</th><th>Movimiento</th><th>Detalle</th><th>Importe</th></tr></thead>
        <tbody>
          <tr><td className="mono">—</td><td>Fondo inicial</td><td /><td className="mono">{dinero2(c.fondo_inicial)}</td></tr>
          {c.movimientos.map((m) => (
            <tr key={`${m.tipo}${m.id}`} className={m.estado === 'ANULADO' ? 'tachado' : ''}>
              <td className="mono">{horaLocal(new Date(m.fecha_hora))}</td>
              <td>{m.descripcion}{m.estado === 'ANULADO' ? ' (ANULADO)' : ''}</td>
              <td>{m.detalle}</td>
              <td className="mono">{m.monto < 0 ? `− ${dinero2(-m.monto)}` : dinero2(m.monto)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="caja-totales">
        <div><span>Fondo inicial</span><strong>$ {dinero2(c.fondo_inicial)}</strong></div>
        <div><span>Ingresos en efectivo</span><strong>$ {dinero2(c.ingresos)}</strong></div>
        <div><span>Egresos</span><strong>− $ {dinero2(c.egresos)}</strong></div>
        <div className="fuerte"><span>Saldo según sistema</span><strong>$ {dinero2(c.saldo)}</strong></div>
        {c.cierre && <>
          <div><span>Efectivo contado</span><strong>$ {dinero2(c.cierre.efectivo_contado)}</strong></div>
          <div className="fuerte"><span>Diferencia</span><strong>{c.cierre.diferencia_actual < 0 ? '− ' : ''}$ {dinero2(Math.abs(c.cierre.diferencia_actual))}</strong></div>
        </>}
        {c.otros_medios.map((o) => <div key={o.metodo}><span>{o.metodo} (no entra en caja)</span><strong>$ {dinero2(o.total)}</strong></div>)}
      </div>
      {c.cierre?.observacion && <p><strong>Observación:</strong> {c.cierre.observacion}</p>}
      {c.cobros.length > 0 && <>
        <h3 className="planilla-subtitulo">Cobros del día</h3>
        <TablaCobros c={c} orden={orden} />
      </>}
      {c.cierre && c.cambios_posteriores.length > 0 && (
        <p><strong>Cambios después del cierre</strong> (al cerrar la diferencia era {firmado(c.cierre.diferencia)}): {c.cambios_posteriores.map((x) => x.texto).join(' · ')}</p>
      )}
      <div className="firma-cierre">
        <p>Cerró: {c.cierre?.cerrada_por ?? '______________________'} {c.cierre && `· ${fechaHora(c.cierre.fecha_cierre)}`}</p>
        <p>Firma: ______________________</p>
      </div>
    </article>
  )
}

/** Módulo 4: caja del día (fondo, cobros en efectivo, egresos, cierre y arqueo). */
export function Caja() {
  const { puede } = useSesion()
  const operador = puede('SECRETARIO', 'ADMIN')
  const [params, setParams] = useSearchParams()
  const dia = params.get('fecha') ?? hoyISO()
  const [c, setC] = useState<CajaDia | null>(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [dialogo, setDialogo] = useState<'abrir' | 'egreso' | null>(null)
  const [anulando, setAnulando] = useState<MovimientoCaja | null>(null)
  const [cerrando, setCerrando] = useState<{ contado: number; observacion: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [orden, setOrden] = useState<OrdenCobros>(() => (localStorage.getItem(CLAVE_ORDEN) as OrdenCobros) || 'hora')
  useEffect(() => { localStorage.setItem(CLAVE_ORDEN, orden) }, [orden])

  const cargar = useCallback(() => {
    api<CajaDia>('/caja', { params: { fecha: dia } }).then((r) => { setC(r); setError('') }).catch((e) => setError(e.message))
  }, [dia])
  useEffect(cargar, [cargar])

  const irA = (f: string) => { setAviso(''); setParams(f === hoyISO() ? {} : { fecha: f }) }
  const listo = (msg: string) => (r: CajaDia) => {
    setDialogo(null); setAnulando(null); setAviso(msg)
    if (r.fecha === dia) setC(r); else irA(r.fecha)
  }

  const cerrar = async () => {
    if (!cerrando || !c) return
    setOcupado(true)
    try {
      const r = await api<CajaDia>(`/caja/${c.fecha}/cerrar`, { method: 'POST', body: { efectivo_contado: cerrando.contado, observacion: cerrando.observacion || null } })
      setC(r); setCerrando(null); setAviso('Caja cerrada.')
    } catch (e) { setError((e as Error).message); setCerrando(null) } finally { setOcupado(false) }
  }

  if (!c) return <section className="pagina">{error ? <div className="error">{error}</div> : <p className="vacio">Cargando…</p>}</section>
  const cerrada = c.estado === 'CERRADA'
  const hoy = hoyISO()

  return (
    <section className="pagina caja">
      <div className="titulo-fila no-imprimir">
        <h1>{c.es_hoy ? 'Caja del día' : 'Caja'}</h1>
        <div className="nav-dia">
          <button className="btn-secundario" onClick={() => irA(sumarDias(dia, -1))} title="Día anterior">←</button>
          <CampoFecha value={dia} onChange={(v) => v && irA(v)} max={hoy} aria-label="Día" />
          <button className="btn-secundario" onClick={() => irA(sumarDias(dia, 1))} disabled={dia >= hoy} title="Día siguiente">→</button>
          {!c.es_hoy && <button className="btn-secundario" onClick={() => irA(hoy)}>Hoy</button>}
          <span className="suave">{diaSemana(dia)}</span>
        </div>
        <span className={`badge ${cerrada ? 'ok' : c.estado === 'ABIERTA' ? 'debe' : 'gris'}`}>
          {cerrada ? 'CERRADA' : c.estado === 'ABIERTA' ? 'ABIERTA' : 'SIN ABRIR'}
        </span>
      </div>

      {c.dias_sin_cerrar.length > 0 && (
        <div className="aviso-regla no-imprimir">
          <span>Quedó sin cerrar la caja del {c.dias_sin_cerrar.map((d, i) => (
            <span key={d}>{i > 0 && ', '}<button className="enlace" onClick={() => irA(d)}>{fecha(d)}</button></span>
          ))}.</span>
        </div>
      )}
      {aviso && <div className="aviso no-imprimir" role="status">{aviso} <button className="enlace" onClick={() => setAviso('')}>✕</button></div>}
      {error && <div className="error no-imprimir" role="alert">{error}</div>}

      <div className="marcador no-imprimir">
        <div className="marcador-celda"><span>Fondo</span><strong>{dinero(c.fondo_inicial)}</strong></div>
        <div className="marcador-celda"><span>Ingresos</span><strong>{dinero(c.ingresos)}</strong></div>
        <div className="marcador-celda blanco"><span>Egresos</span><strong>{dinero(c.egresos)}</strong></div>
        <div className="marcador-celda"><span>Saldo en caja</span><strong>{dinero(c.saldo)}</strong></div>
      </div>

      <div className="caja-grilla no-imprimir">
        <div>
          <h2 className="etiqueta-display">Movimientos</h2>
          <ol className="linea-tiempo">
            {c.estado !== 'SIN_ABRIR' && (
              <li className="mov apertura">
                <span className="mov-hora">{horaLocal(new Date(c.fecha_apertura!))}</span>
                <div className="mov-caja"><span>Apertura · fondo inicial <span className="suave">({c.abierta_por})</span></span>
                  <strong className="mov-monto">{firmado(c.fondo_inicial)}</strong></div>
              </li>
            )}
            {c.movimientos.map((m) => (
              <li key={`${m.tipo}${m.id}`} className={`mov ${m.tipo === 'EGRESO' ? 'egreso' : 'ingreso'}${m.estado === 'ANULADO' ? ' anulado' : ''}`}>
                <span className="mov-hora">{m.fecha_registro ? '—' : horaLocal(new Date(m.fecha_hora))}</span>
                <div className="mov-caja">
                  <span>
                    {m.tipo === 'COBRO' ? <Link to={`/comprobante/${m.id}`}>{m.descripcion}</Link> : m.descripcion}
                    {m.detalle && <span className="suave"> · {m.detalle}</span>}
                    {m.estado === 'ANULADO' && <span className="suave"> · ANULADO: {m.motivo_anulacion}</span>}
                    {m.fecha_registro && <span className="suave"> · cargado el {fechaHora(m.fecha_registro)}</span>}
                    {m.descontado && <span className="badge gris">DESCONTADO</span>}
                  </span>
                  <span className="mov-acciones">
                    <strong className="mov-monto">{firmado(m.monto)}</strong>
                    {operador && m.anulable && <button className="enlace rojo" onClick={() => setAnulando(m)}>Anular</button>}
                  </span>
                </div>
              </li>
            ))}
            {c.estado === 'SIN_ABRIR' && c.movimientos.length === 0 && <li className="vacio">No hay movimientos en efectivo este día.</li>}
          </ol>
        </div>

        <aside className="panel-caja">
          {c.estado === 'SIN_ABRIR' ? (
            <>
              <h2 className="etiqueta-display">Caja sin abrir</h2>
              {c.es_hoy
                ? <p className="suave">Para cobrar en efectivo o cargar egresos, abrí la caja con el fondo con que arranca.</p>
                : <p className="suave">Ese día no se abrió la caja. Si hubo movimientos, figuran con fondo 0.</p>}
              {operador && c.es_hoy && <button className="btn-principal" onClick={() => setDialogo('abrir')}>ABRIR CAJA</button>}
            </>
          ) : cerrada && c.cierre ? (
            <>
              <h2 className="etiqueta-display">Cierre y arqueo</h2>
              <div className="arqueo">
                <div className="arqueo-fila"><span>Saldo al cerrar</span><strong>{dinero(c.cierre.saldo_esperado)}</strong></div>
                <div className="arqueo-fila"><span>Efectivo contado</span><strong>{dinero(c.cierre.efectivo_contado)}</strong></div>
                <div className="arqueo-fila"><span>Diferencia al cerrar</span>
                  <strong className={c.cierre.diferencia < 0 ? 'rojo' : c.cierre.diferencia > 0 ? 'verde' : ''}>{firmado(c.cierre.diferencia)}</strong></div>
                {c.cierre.observacion && <p className="suave">«{c.cierre.observacion}»</p>}
                <p className="suave">Cerró {c.cierre.cerrada_por} el {fechaHora(c.cierre.fecha_cierre)}</p>
              </div>
              {c.cambios_posteriores.length > 0 && (
                <div className="cambios-posteriores">
                  <h3>Cambios después del cierre</h3>
                  <ul>
                    {c.cambios_posteriores.map((x, i) => (
                      <li key={i}><span>{fechaHora(x.fecha_hora)} · {x.texto}{x.usuario && ` · ${x.usuario}`}</span><strong>{firmado(x.monto)}</strong></li>
                    ))}
                  </ul>
                  <div className="arqueo-fila"><span>Diferencia actual</span>
                    <strong className={c.cierre.diferencia_actual < 0 ? 'rojo' : c.cierre.diferencia_actual > 0 ? 'verde' : ''}>{firmado(c.cierre.diferencia_actual)}</strong></div>
                </div>
              )}
            </>
          ) : (
            <>
              <h2 className="etiqueta-display">Cierre y arqueo</h2>
              {operador ? <Arqueo c={c} onCerrar={(contado, observacion) => setCerrando({ contado, observacion })} />
                : <p className="suave">La caja está abierta. Saldo según sistema: <strong>{dinero(c.saldo)}</strong>.</p>}
            </>
          )}

          {operador && (c.estado !== 'SIN_ABRIR' || !c.es_hoy) && (
            <button className="btn-secundario" onClick={() => setDialogo('egreso')}>+ EGRESO</button>
          )}

          {c.otros_medios.length > 0 && (
            <div className="otros-medios">
              <h3>Otros medios <small>(no entran en la caja)</small></h3>
              <ul>{c.otros_medios.map((o) => <li key={o.metodo}><span>{o.metodo} · {o.cantidad} cobro{o.cantidad > 1 ? 's' : ''}</span><strong>{dinero(o.total)}</strong></li>)}</ul>
            </div>
          )}
          <button className="btn-secundario" onClick={() => window.print()}>Imprimir planilla <kbd>Ctrl P</kbd></button>
        </aside>
      </div>

      <div className="cobros-dia no-imprimir">
        <div className="cobros-dia-titulo">
          <h2 className="etiqueta-display">Cobros del día <small>{c.cobros.length} concepto{c.cobros.length === 1 ? '' : 's'}</small></h2>
          {c.cobros.length > 1 && (
            <div className="subnav" role="group" aria-label="Ordenar cobros">
              <span className="suave">Ordenar por</span>
              {ORDENES.map((o) => (
                <button key={o.valor} className={`chip${orden === o.valor ? ' on' : ''}`} onClick={() => setOrden(o.valor)}>{o.texto}</button>
              ))}
            </div>
          )}
        </div>
        {c.cobros.length ? <div className="desliza"><TablaCobros c={c} orden={orden} /></div> : <p className="vacio">No hubo cobros este día.</p>}
      </div>

      <Planilla c={c} orden={orden} />

      {dialogo === 'abrir' && <AbrirCaja onCancelar={() => setDialogo(null)} onListo={listo('Caja abierta.')} />}
      {dialogo === 'egreso' && <NuevoEgreso dia={dia} onCancelar={() => setDialogo(null)} onListo={listo('Egreso registrado.')} />}
      {anulando && <AnularEgreso m={anulando} onCancelar={() => setAnulando(null)} onListo={listo('Egreso anulado.')} />}
      {cerrando && (
        <Confirmacion titulo={`¿Cerrar la caja del ${fecha(c.fecha)}?`} textoConfirmar="CERRAR CAJA" onConfirmar={cerrar}
          onCancelar={() => setCerrando(null)} ocupado={ocupado}>
          <ul className="modal-lista">
            <li><span>Saldo según sistema</span><span>{dinero(c.saldo)}</span></li>
            <li><span>Efectivo contado</span><span>{dinero(cerrando.contado)}</span></li>
          </ul>
          <p className="modal-total"><span>Diferencia</span><strong>{firmado(Math.round((cerrando.contado - c.saldo) * 100) / 100)}</strong></p>
          {cerrando.observacion && <p className="suave">«{cerrando.observacion}»</p>}
          <p className="suave">Si después se anula un cobro o se carga un egreso de este día, el arqueo se recalcula y queda la lista de cambios.</p>
        </Confirmacion>
      )}
    </section>
  )
}

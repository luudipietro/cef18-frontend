import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { ArancelAdmin, Montos as TMontos } from '../api/tipos'
import { Confirmacion } from '../components/Confirmacion'
import { dinero } from '../utils/formato'

/** Importes para editar con coma decimal: 1234.5 ↔ "1234,5" (los puntos se toman como separador de miles). */
const aTexto = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
const aNumero = (t: string) => (t.trim() === '' ? NaN : Number(t.replace(/\./g, '').replace(',', '.')))

interface FormArancel { id?: number; nombre: string; monto: string; monto_profesor: string; activo: boolean }

function EditarArancel({ a, onListo, onCancelar }: { a?: ArancelAdmin; onListo: (msg: string) => void; onCancelar: () => void }) {
  const [f, setF] = useState<FormArancel>({ id: a?.id, nombre: a?.nombre ?? '', monto: aTexto(a?.monto), monto_profesor: aTexto(a?.monto_profesor ?? 0), activo: a?.activo ?? true })
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const monto = aNumero(f.monto)
  const profesor = aNumero(f.monto_profesor)
  const cambiaMonto = !!a && monto !== a.monto
  const cambiaProfesor = !!a && profesor !== a.monto_profesor

  const guardar = async () => {
    if (!f.nombre.trim()) { setError('Falta el nombre.'); return }
    if (!(monto >= 0) || !(profesor >= 0)) { setError('Los montos tienen que ser números (0 o más).'); return }
    setOcupado(true)
    setError('')
    const body = { nombre: f.nombre, monto, monto_profesor: profesor, activo: f.activo }
    try {
      if (a) {
        const r = await api<{ regenerados: number }>(`/montos/aranceles/${a.id}`, { method: 'PUT', body })
        onListo(`«${f.nombre}» guardado.${r.regenerados ? ` Se actualizaron ${r.regenerados} cuota${r.regenerados > 1 ? 's' : ''} pendiente${r.regenerados > 1 ? 's' : ''} al monto nuevo.` : ''}`)
      } else {
        await api('/montos/aranceles', { method: 'POST', body })
        onListo(`Arancel «${f.nombre}» creado.`)
      }
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  const campo = (k: 'monto' | 'monto_profesor') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value.replace(/[^\d,.]/g, '') }))

  return (
    <Confirmacion titulo={a ? `Arancel ${a.nombre}` : 'Nuevo arancel'} textoConfirmar="GUARDAR" onConfirmar={guardar}
      onCancelar={onCancelar} ocupado={ocupado} enfocarBoton={false} ancho>
      <div className="form-modal" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); guardar() } }}>
        <label className="campo ancho-total">Nombre
          <input value={f.nombre} autoFocus={!a} onChange={(e) => setF((x) => ({ ...x, nombre: e.target.value }))} maxLength={40} />
        </label>
        <label className="campo">Cuota social ($ por mes)
          <input inputMode="decimal" value={f.monto} autoFocus={!!a} onChange={campo('monto')} />
        </label>
        <label className="campo">Para el profesor ($ por cuota cobrada)
          <input inputMode="decimal" value={f.monto_profesor} onChange={campo('monto_profesor')} />
        </label>
        <label className="check-linea ancho-total">
          <input type="checkbox" checked={f.activo} onChange={(e) => setF((x) => ({ ...x, activo: e.target.checked }))} />
          Activo (se puede elegir al dar de alta o editar un socio)
        </label>
      </div>
      {cambiaMonto && (
        <div className="aviso-regla">
          {a!.cuotas_pendientes > 0
            ? `Las ${a!.cuotas_pendientes} cuotas PENDIENTES de este arancel pasan de ${dinero(a!.monto)} a ${dinero(monto)}: las anteriores quedan anuladas con el motivo del cambio. Las cuotas pagadas o con pagos parciales no cambian.`
            : `No hay cuotas pendientes de este arancel: el monto nuevo se usa en las cuotas que se generen desde ahora.`}
        </div>
      )}
      {cambiaProfesor && (
        <p className="nota">El monto para el profesor se usa en las liquidaciones que se generen o recalculen desde ahora; las
          cerradas conservan el monto con que se calcularon.</p>
      )}
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

function EditarSeguro({ s, onListo, onCancelar }: { s: TMontos['seguro']; onListo: (msg: string) => void; onCancelar: () => void }) {
  const [base, setBase] = useState(aTexto(s.precio_base))
  const [cuota, setCuota] = useState(aTexto(s.precio_cuota))
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const enCuotas = s.permite_cuotas && s.cantidad_cuotas > 1

  const guardar = async () => {
    const b = aNumero(base)
    const c = aNumero(cuota)
    if (!(b > 0) || (enCuotas && !(c > 0))) { setError('Los precios tienen que ser mayores que 0.'); return }
    setOcupado(true)
    try {
      const r = await api<{ regenerados: number }>('/montos/seguro', { method: 'PUT', body: { precio_base: b, precio_cuota: enCuotas ? c : null } })
      onListo(`Seguro guardado.${r.regenerados ? ` Se actualizaron ${r.regenerados} cargo${r.regenerados > 1 ? 's' : ''} pendiente${r.regenerados > 1 ? 's' : ''} del seguro.` : ''}`)
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <Confirmacion titulo={s.nombre} textoConfirmar="GUARDAR" onConfirmar={guardar} onCancelar={onCancelar}
      ocupado={ocupado} enfocarBoton={false}>
      <div className="form-modal" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); guardar() } }}>
        <label className="campo">Pago único ($)
          <input inputMode="decimal" autoFocus value={base} onChange={(e) => setBase(e.target.value.replace(/[^\d,.]/g, ''))} />
        </label>
        {enCuotas && (
          <label className="campo">Cada cuota ($, son {s.cantidad_cuotas})
            <input inputMode="decimal" value={cuota} onChange={(e) => setCuota(e.target.value.replace(/[^\d,.]/g, ''))} />
          </label>
        )}
      </div>
      <div className="aviso-regla">
        {s.cargos_pendientes > 0
          ? `Los ${s.cargos_pendientes} cargos del seguro PENDIENTES (sin ningún pago) se actualizan al precio nuevo; los anteriores quedan anulados con el motivo. Los que tienen pagos no cambian.`
          : 'No hay cargos del seguro pendientes: el precio nuevo se usa en los socios que se den de alta desde ahora.'}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

/** Administrador: montos de la cuota social por arancel, monto por cuota para el profesor y precio del seguro. */
export function Montos() {
  const [m, setM] = useState<TMontos | null>(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [dialogo, setDialogo] = useState<{ tipo: 'arancel'; a?: ArancelAdmin } | { tipo: 'seguro' } | null>(null)

  const cargar = useCallback(() => { api<TMontos>('/montos').then(setM).catch((e) => setError(e.message)) }, [])
  useEffect(cargar, [cargar])
  const listo = (msg: string) => { setDialogo(null); setAviso(msg); cargar() }

  if (!m) return <section className="pagina">{error ? <div className="error">{error}</div> : <p className="vacio">Cargando…</p>}</section>
  const s = m.seguro

  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>Montos</h1>
        <p className="ayuda">Cuota social por arancel, lo que cobra el profesor por cada cuota y precio del seguro</p>
      </div>
      {aviso && <div className="aviso" role="status">{aviso} <button className="enlace" onClick={() => setAviso('')}>✕</button></div>}
      {error && <div className="error" role="alert">{error}</div>}

      <div className="montos-grilla">
        <div>
          <div className="fila-entre">
            <h2 className="etiqueta-display">Cuota social por arancel</h2>
            <button className="btn-secundario" onClick={() => setDialogo({ tipo: 'arancel' })}>+ Nuevo arancel</button>
          </div>
          <div className="desliza">
            <table className="lista-socios">
            <thead>
              <tr><th>Arancel</th><th className="derecha">Cuota social</th><th className="derecha">Para el profesor</th>
                <th className="derecha">Socios activos</th><th className="derecha">Cuotas pendientes</th><th>Estado</th><th aria-label="Acciones" /></tr>
            </thead>
            <tbody>
              {m.aranceles.map((a) => (
                <tr key={a.id} className={a.activo ? '' : 'baja'} onClick={() => setDialogo({ tipo: 'arancel', a })}>
                  <td className="nombre">{a.nombre}</td>
                  <td className="derecha importe-liq">{dinero(a.monto)}</td>
                  <td className="derecha importe-liq">{dinero(a.monto_profesor)}</td>
                  <td className="derecha">{a.socios_activos}</td>
                  <td className="derecha">{a.cuotas_pendientes}</td>
                  <td>{a.activo ? <span className="badge ok">ACTIVO</span> : <span className="badge gris">INACTIVO</span>}</td>
                  <td><button className="enlace" title="Editar">✎</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="nota">Al cambiar el monto de una cuota, las cuotas <strong>pendientes</strong> de ese arancel se
            actualizan (las anteriores quedan anuladas con el motivo). Las pagadas y las que tienen pagos parciales no
            cambian.</p>
        </div>

        <aside className="montos-cuota">
          <h2 className="etiqueta-display">{s.nombre}</h2>
          <ul>
            <li><span>Pago único</span><strong>{dinero(s.precio_base)}</strong></li>
            {s.permite_cuotas && s.cantidad_cuotas > 1 && s.precio_cuota != null && (
              <li><span>En {s.cantidad_cuotas} cuotas</span><strong>{s.cantidad_cuotas} × {dinero(s.precio_cuota)}</strong></li>
            )}
            <li><span>Cargos pendientes</span><strong>{s.cargos_pendientes}</strong></li>
          </ul>
          <button className="btn-secundario" onClick={() => setDialogo({ tipo: 'seguro' })}>Cambiar precio</button>
        </aside>
      </div>

      {dialogo?.tipo === 'arancel' && <EditarArancel a={dialogo.a} onListo={listo} onCancelar={() => setDialogo(null)} />}
      {dialogo?.tipo === 'seguro' && <EditarSeguro s={s} onListo={listo} onCancelar={() => setDialogo(null)} />}
    </section>
  )
}

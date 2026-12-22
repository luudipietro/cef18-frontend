import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Arancel, Categoria, Profesor } from '../api/tipos'
import { useSesion } from '../auth/AuthContext'
import { Link } from 'react-router-dom'
import { CampoFecha } from '../components/Campos'
import { Confirmacion } from '../components/Confirmacion'
import { SubnavProfes } from '../components/SubnavProfes'
import { dinero, dni, fecha, hoyISO } from '../utils/formato'

type Dialogo = { tipo: 'nuevo' } | { tipo: 'editar'; p: Profesor } | { tipo: 'categorias'; p: Profesor }

function FormProfesor({ p, onListo, onCancelar }: { p?: Profesor; onListo: () => void; onCancelar: () => void }) {
  const [c, setC] = useState({ dni: p?.dni ?? '', nombre: p?.nombre ?? '', apellido: p?.apellido ?? '',
    telefono: p?.telefono ?? '', email: p?.email ?? '' })
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const set = (k: keyof typeof c) => (e: { target: { value: string } }) => setC((x) => ({ ...x, [k]: e.target.value }))

  const guardar = async () => {
    setError('')
    setOcupado(true)
    const body = { ...c, telefono: c.telefono.trim() || null, email: c.email.trim() || null }
    try {
      await api(p ? `/profesores/${p.id}` : '/profesores', { method: p ? 'PUT' : 'POST', body })
      onListo()
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <Confirmacion titulo={p ? `Editar a ${p.apellido}, ${p.nombre}` : 'Nuevo profesor'} textoConfirmar={p ? 'GUARDAR' : 'DAR DE ALTA'}
      onConfirmar={guardar} onCancelar={onCancelar} ocupado={ocupado} enfocarBoton={false} ancho>
      <div className="form-modal">
        <label className="campo">Apellido<input autoFocus value={c.apellido} onChange={set('apellido')} /></label>
        <label className="campo">Nombre<input value={c.nombre} onChange={set('nombre')} /></label>
        <label className="campo">DNI
          <input value={dni(c.dni)} inputMode="numeric" placeholder="00.000.000"
            onChange={(e) => setC((x) => ({ ...x, dni: e.target.value.replace(/\D/g, '').slice(0, 9) }))} />
        </label>
        <label className="campo">Celular<input value={c.telefono} onChange={set('telefono')} /></label>
        <label className="campo ancho-total">Email<input type="email" value={c.email} onChange={set('email')} /></label>
        {!p && <p className="nota ancho-total">Si el DNI corresponde a un socio o a un usuario ya cargado, se usa su ficha.</p>}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

function Categorias({ p, categorias, onCambio, onCerrar }: {
  p: Profesor; categorias: Categoria[]; onCambio: (p: Profesor) => void; onCerrar: () => void
}) {
  const [categoria, setCategoria] = useState('')
  const [desde, setDesde] = useState(hoyISO())
  const [error, setError] = useState('')

  const enviar = async (ruta: string, body: unknown) => {
    setError('')
    try { onCambio(await api<Profesor>(ruta, { method: 'POST', body })) } catch (e) { setError((e as Error).message) }
  }

  return (
    <Confirmacion titulo={`Categorías de ${p.apellido.toUpperCase()}, ${p.nombre}`} textoConfirmar="LISTO" onConfirmar={onCerrar}
      onCancelar={onCerrar} enfocarBoton={false} ancho>
      {p.asignaciones.length === 0 ? <p className="suave">Todavía no dirige ninguna categoría.</p> : (
        <div className="desliza">
          <table className="tabla-historial">
          <thead><tr><th>Categoría</th><th>Desde</th><th>Hasta</th><th /></tr></thead>
          <tbody>
            {p.asignaciones.map((a) => (
              <tr key={a.id} className={a.fecha_hasta ? 'anulado' : ''}>
                <td className="negrita">{a.categoria}</td><td>{fecha(a.fecha_desde)}</td>
                <td>{a.fecha_hasta ? fecha(a.fecha_hasta) : <span className="badge ok">VIGENTE</span>}</td>
                <td className="derecha">{!a.fecha_hasta && (
                  <button className="enlace rojo" title="Deja de dirigirla desde hoy (no se borra: las liquidaciones anteriores la siguen mostrando)"
                    onClick={() => enviar(`/profesores/${p.id}/categorias/${a.id}/cerrar`, {})}>Quitar</button>
                )}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      <div className="asignar-fila">
        <label className="campo">Asignar categoría
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Elegir…</option>
            {categorias.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </label>
        <label className="campo corto">Desde<CampoFecha value={desde} onChange={setDesde} /></label>
        <button className="btn-secundario" disabled={!categoria}
          onClick={() => enviar(`/profesores/${p.id}/categorias`, { categoria_id: Number(categoria), fecha_desde: desde })
            .then(() => setCategoria(''))}>+ Asignar</button>
      </div>
      <p className="nota">Una categoría puede tener varios profesores: la liquidación muestra el monto de la categoría y quiénes la dirigen.</p>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

/** Profesores, sus categorías y los montos por cuota que se liquidan. */
export function Profesores() {
  const { puede } = useSesion()
  const admin = puede('ADMIN')
  const [profesores, setProfesores] = useState<Profesor[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [aranceles, setAranceles] = useState<Arancel[]>([])
  const [dialogo, setDialogo] = useState<Dialogo | null>(null)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  const cargar = useCallback(() => {
    api<Profesor[]>('/profesores').then(setProfesores).catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    cargar()
    api<Categoria[]>('/categorias').then(setCategorias)
    api<Arancel[]>('/aranceles').then(setAranceles)
  }, [cargar])

  const listo = (mensaje: string) => { setDialogo(null); setAviso(mensaje); cargar() }
  const dirigidas = new Set(profesores.flatMap((p) => p.categorias_vigentes))
  const sinProfesor = categorias.filter((c) => !dirigidas.has(c.nombre))

  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>Pago a profesores</h1>
        <p className="ayuda">{profesores.length} profesores · {dirigidas.size} categorías con profesor</p>
      </div>
      <div className="fila-entre">
        <SubnavProfes />
        {admin && <button className="btn-principal" onClick={() => { setError(''); setDialogo({ tipo: 'nuevo' }) }}>+ NUEVO PROFESOR</button>}
      </div>
      {aviso && <div className="aviso" role="status">{aviso} <button className="enlace" onClick={() => setAviso('')}>✕</button></div>}
      {error && <div className="error" role="alert">{error}</div>}

      <div className="profes-grilla">
        <div>
          {profesores.length === 0 ? <p className="vacio">Todavía no hay profesores cargados.</p> : (
            <div className="desliza">
              <table className="lista-socios tabla-usuarios">
              <thead><tr><th>Apellido y nombre</th><th>DNI</th><th>Celular</th><th>Categorías que dirige</th>{admin && <th aria-label="Acciones" />}</tr></thead>
              <tbody>
                {profesores.map((p) => (
                  <tr key={p.id}>
                    <td className="nombre">{p.apellido.toUpperCase()}, {p.nombre}</td>
                    <td>{dni(p.dni)}</td>
                    <td>{p.telefono ?? <span className="suave">—</span>}</td>
                    <td>{p.categorias_vigentes.length
                      ? <span className="badges">{p.categorias_vigentes.map((c) => <span key={c} className="badge gris">{c}</span>)}</span>
                      : <span className="suave">Ninguna</span>}</td>
                    {admin && (
                      <td className="acciones-fila">
                        <button className="enlace" onClick={() => { setError(''); setDialogo({ tipo: 'categorias', p }) }}>Categorías</button>
                        <button className="enlace" onClick={() => { setError(''); setDialogo({ tipo: 'editar', p }) }}>Editar</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
          {sinProfesor.length > 0 && (
            <p className="nota">Sin profesor asignado: {sinProfesor.map((c) => c.nombre).join(', ')}. Igual se liquidan: la
              liquidación muestra su monto.</p>
          )}
        </div>
        <aside className="montos-cuota">
          <h2 className="etiqueta-display">Monto por cuota cobrada</h2>
          <p className="suave">Lo que se liquida por cada cuota que queda pagada, según su tipo. Con descuento, en proporción
            a lo cobrado.</p>
          <ul>
            {aranceles.filter((a) => a.monto > 0).map((a) => (
              <li key={a.id}><span>{a.nombre} <small className="suave">(cuota {dinero(a.monto)})</small></span>
                <strong>{dinero(a.monto_profesor)}</strong></li>
            ))}
          </ul>
          <p className="nota">Un cambio vale para las liquidaciones que se calculen o recalculen desde ahora: las cerradas
            conservan el monto con que se calcularon.</p>
          {puede('ADMIN') && <Link className="enlace" to="/montos">Editar montos →</Link>}
        </aside>
      </div>

      {dialogo?.tipo === 'nuevo' && <FormProfesor onCancelar={() => setDialogo(null)} onListo={() => listo('Profesor dado de alta.')} />}
      {dialogo?.tipo === 'editar' && <FormProfesor p={dialogo.p} onCancelar={() => setDialogo(null)} onListo={() => listo('Cambios guardados.')} />}
      {dialogo?.tipo === 'categorias' && (
        <Categorias p={dialogo.p} categorias={categorias} onCerrar={() => { setDialogo(null); cargar() }}
          onCambio={(p) => { setDialogo({ tipo: 'categorias', p }); cargar() }} />
      )}
    </section>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Rol, UsuarioAdmin } from '../api/tipos'
import { useSesion } from '../auth/AuthContext'
import { Confirmacion } from '../components/Confirmacion'
import { ROLES, dni } from '../utils/formato'

type Dialogo =
  | { tipo: 'nuevo' }
  | { tipo: 'editar'; u: UsuarioAdmin }
  | { tipo: 'password'; u: UsuarioAdmin }
  | { tipo: 'estado'; u: UsuarioAdmin }

const DESCRIPCION_ROL: Record<Rol, string> = {
  SECRETARIO: 'Atiende a los socios: altas, cobros, comprobantes y anulaciones.',
  ENCARGADO_PAGOS: 'Consulta cobros y liquida a los profesores. No cobra.',
  ADMIN: 'Todo lo anterior, más usuarios, cuotas del mes y autorización de descuentos.',
}

function SelectorRol({ valor, onChange, deshabilitado }: { valor: Rol; onChange: (r: Rol) => void; deshabilitado?: boolean }) {
  return (
    <div className="selector-rol" role="radiogroup" aria-label="Rol">
      {(Object.keys(ROLES) as Rol[]).map((r) => (
        <label key={r} className={valor === r ? 'on' : ''}>
          <input type="radio" name="rol" checked={valor === r} disabled={deshabilitado} onChange={() => onChange(r)} />
          <strong>{ROLES[r]}</strong>
          <small>{DESCRIPCION_ROL[r]}</small>
        </label>
      ))}
    </div>
  )
}

/** Alta y edición de un usuario. */
function FormUsuario({ u, onListo, onCancelar }: { u?: UsuarioAdmin; onListo: () => void; onCancelar: () => void }) {
  const { usuario: yo } = useSesion()
  const [c, setC] = useState({ dni: u?.dni ?? '', nombre: u?.nombre ?? '', apellido: u?.apellido ?? '',
    username: u?.username ?? '', password: '', rol: (u?.rol ?? 'SECRETARIO') as Rol })
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const set = (k: keyof typeof c) => (e: { target: { value: string } }) => setC((p) => ({ ...p, [k]: e.target.value }))

  const guardar = async () => {
    setError('')
    setOcupado(true)
    try {
      if (u) await api(`/usuarios/${u.id}`, { method: 'PUT', body: { nombre: c.nombre, apellido: c.apellido, rol: c.rol } })
      else await api('/usuarios', { method: 'POST', body: c })
      onListo()
    } catch (e) { setError((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <Confirmacion titulo={u ? `Editar usuario «${u.username}»` : 'Nuevo usuario'} textoConfirmar={u ? 'GUARDAR' : 'CREAR USUARIO'}
      onConfirmar={guardar} onCancelar={onCancelar} ocupado={ocupado} enfocarBoton={false} ancho>
      <div className="form-modal">
        <label className="campo">Apellido<input autoFocus value={c.apellido} onChange={set('apellido')} /></label>
        <label className="campo">Nombre<input value={c.nombre} onChange={set('nombre')} /></label>
        <label className="campo">DNI
          <input value={dni(c.dni)} inputMode="numeric" disabled={!!u} placeholder="00.000.000"
            onChange={(e) => setC((p) => ({ ...p, dni: e.target.value.replace(/\D/g, '').slice(0, 9) }))} />
        </label>
        <label className="campo">Nombre de usuario
          <input value={c.username} disabled={!!u} placeholder="ej.: mgomez" onChange={set('username')} />
        </label>
        {!u && (
          <label className="campo ancho-total">Contraseña inicial (8 caracteres o más)
            <input type="password" autoComplete="new-password" value={c.password} onChange={set('password')} />
          </label>
        )}
        <div className="campo ancho-total">Rol
          <SelectorRol valor={c.rol} onChange={(r) => setC((p) => ({ ...p, rol: r }))} deshabilitado={u?.id === yo?.id} />
          {u?.id === yo?.id && <small className="suave">No podés cambiar tu propio rol.</small>}
        </div>
        {!u && <p className="nota ancho-total">Si el DNI corresponde a un socio ya cargado, se usa su ficha.</p>}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

function FormPassword({ u, onListo, onCancelar }: { u: UsuarioAdmin; onListo: () => void; onCancelar: () => void }) {
  const [password, setPassword] = useState('')
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState('')
  const guardar = async () => {
    if (password !== repetir) { setError('Las contraseñas no coinciden.'); return }
    try {
      await api(`/usuarios/${u.id}/password`, { method: 'POST', body: { password } })
      onListo()
    } catch (e) { setError((e as Error).message) }
  }
  return (
    <Confirmacion titulo={`Nueva contraseña para «${u.username}»`} textoConfirmar="CAMBIAR CONTRASEÑA" onConfirmar={guardar}
      onCancelar={onCancelar} enfocarBoton={false}>
      <p className="suave">El usuario deberá ingresar con esta contraseña la próxima vez.</p>
      <label className="campo">Contraseña nueva (8 caracteres o más)
        <input type="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <label className="campo">Repetir contraseña
        <input type="password" autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') guardar() }} />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
    </Confirmacion>
  )
}

/** Panel del administrador para gestionar los usuarios del sistema. */
export function Usuarios() {
  const { usuario: yo } = useSesion()
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [dialogo, setDialogo] = useState<Dialogo | null>(null)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  const cargar = useCallback(() => {
    api<UsuarioAdmin[]>('/usuarios').then(setUsuarios).catch((e) => setError(e.message))
  }, [])
  useEffect(cargar, [cargar])

  const listo = (mensaje: string) => { setDialogo(null); setAviso(mensaje); cargar() }

  const cambiarEstado = async (u: UsuarioAdmin) => {
    try {
      await api(`/usuarios/${u.id}/${u.activo ? 'desactivar' : 'activar'}`, { method: 'POST' })
      listo(u.activo ? `«${u.username}» quedó desactivado: ya no puede ingresar.` : `«${u.username}» puede volver a ingresar.`)
    } catch (e) { setDialogo(null); setError((e as Error).message) }
  }

  const activos = usuarios.filter((u) => u.activo).length

  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>Usuarios</h1>
        <p className="ayuda">Quiénes pueden ingresar al sistema y qué puede hacer cada uno · {activos} activos de {usuarios.length}</p>
      </div>
      <div className="fila-entre">
        <div className="leyenda">
          {(Object.keys(ROLES) as Rol[]).map((r) => <span key={r}><span className={`rol-punto rol-${r}`} />{ROLES[r]}</span>)}
        </div>
        <button className="btn-principal" onClick={() => { setError(''); setDialogo({ tipo: 'nuevo' }) }}>+ NUEVO USUARIO</button>
      </div>
      {aviso && <div className="aviso" role="status">{aviso} <button className="enlace" onClick={() => setAviso('')}>✕</button></div>}
      {error && <div className="error" role="alert">{error}</div>}

      <div className="desliza">
        <table className="lista-socios tabla-usuarios">
        <thead>
          <tr><th>Usuario</th><th>Apellido y nombre</th><th>DNI</th><th>Rol</th><th>Estado</th><th aria-label="Acciones" /></tr>
        </thead>
        <tbody>
          {usuarios.map((u) => (
            <tr key={u.id} className={u.activo ? '' : 'baja'}>
              <td className="nombre mono">{u.username}{u.id === yo?.id && <span className="badge gris yo">VOS</span>}</td>
              <td>{u.apellido.toUpperCase()}, {u.nombre}{u.es_socio && <span className="suave"> · también socio</span>}</td>
              <td>{dni(u.dni)}</td>
              <td><span className={`rol-punto rol-${u.rol}`} />{ROLES[u.rol]}</td>
              <td>{u.activo ? <span className="badge ok">ACTIVO</span> : <span className="badge gris">DESACTIVADO</span>}</td>
              <td className="acciones-fila">
                <button className="enlace" onClick={() => { setError(''); setDialogo({ tipo: 'editar', u }) }}>Editar</button>
                <button className="enlace" onClick={() => { setError(''); setDialogo({ tipo: 'password', u }) }}>Contraseña</button>
                {u.id !== yo?.id && (
                  <button className={`enlace${u.activo ? ' rojo' : ''}`} onClick={() => { setError(''); setDialogo({ tipo: 'estado', u }) }}>
                    {u.activo ? 'Desactivar' : 'Activar'}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      {dialogo?.tipo === 'nuevo' && <FormUsuario onCancelar={() => setDialogo(null)} onListo={() => listo('Usuario creado.')} />}
      {dialogo?.tipo === 'editar' && <FormUsuario u={dialogo.u} onCancelar={() => setDialogo(null)} onListo={() => listo('Cambios guardados.')} />}
      {dialogo?.tipo === 'password' && <FormPassword u={dialogo.u} onCancelar={() => setDialogo(null)}
        onListo={() => listo(`Contraseña de «${dialogo.u.username}» actualizada.`)} />}
      {dialogo?.tipo === 'estado' && (
        <Confirmacion titulo={dialogo.u.activo ? `¿Desactivar a «${dialogo.u.username}»?` : `¿Activar a «${dialogo.u.username}»?`}
          textoConfirmar={dialogo.u.activo ? 'DESACTIVAR' : 'ACTIVAR'} peligro={dialogo.u.activo}
          onConfirmar={() => cambiarEstado(dialogo.u)} onCancelar={() => setDialogo(null)}>
          <p>{dialogo.u.activo
            ? 'No podrá ingresar al sistema y su sesión actual se cierra. No se borra nada de lo que registró (cobros, altas, anulaciones).'
            : 'Podrá volver a ingresar con su contraseña.'}</p>
        </Confirmacion>
      )}
    </section>
  )
}

import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import escudo from '../assets/escudo.png'
import { useSesion } from '../auth/AuthContext'
import { ROLES, fechaHora } from '../utils/formato'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

const DORSALES = [
  { num: '1', nombre: 'Socios', ruta: '/socios', prefijos: ['/socios'] },
  { num: '2', nombre: 'Cobros', ruta: '/cobros', prefijos: ['/cobros', '/comprobante'] },
  { num: '3', nombre: 'Profes', ruta: '/profes', prefijos: ['/profes'] },
  { num: '4', nombre: 'Caja', ruta: '/caja', prefijos: ['/caja'] },
  { num: '5', nombre: 'Reportes', ruta: '/reportes', prefijos: ['/reportes'] },
]

function Reloj() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  return <span className="reloj">{DIAS[ahora.getDay()]} {fechaHora(ahora)}</span>
}

/** Barra superior con los módulos como dorsales numerados (sin barra lateral). */
export function Layout() {
  const { usuario, salir, puede } = useSesion()
  const { pathname } = useLocation()
  const navegar = useNavigate()

  // Atajos con Alt: funcionan aunque el cursor esté en un campo de texto.
  // (Ctrl+N y Ctrl+1…5 los reserva el navegador para ventanas y pestañas.)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return
      const d = DORSALES.find((x) => e.code === `Digit${x.num}` || e.code === `Numpad${x.num}`)
      if (d) { e.preventDefault(); navegar(d.ruta) }
      else if (e.code === 'KeyB') { e.preventDefault(); window.dispatchEvent(new Event('cef18:buscar')); if (pathname !== '/socios' && pathname !== '/cobros') navegar('/socios') }
      else if (e.code === 'KeyN' && puede('SECRETARIO', 'ADMIN')) { e.preventDefault(); navegar('/socios/nuevo') }
      else if (e.code === 'KeyU' && puede('ADMIN')) { e.preventDefault(); navegar('/usuarios') }
      else if (e.code === 'KeyM' && puede('ADMIN')) { e.preventDefault(); navegar('/montos') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navegar, pathname, puede])

  return (
    <div className="app">
      <header className="barra">
        <nav className="dorsales" aria-label="Módulos">
          {DORSALES.map((d) => {
            const activo = d.prefijos.some((p) => pathname.startsWith(p))
            return (
              <Link key={d.num} to={d.ruta} className={`dorsal${activo ? ' activo' : ''}`} aria-current={activo ? 'page' : undefined}
                title={`Alt + ${d.num}`} aria-keyshortcuts={`Alt+${d.num}`}>
                <span className="dorsal-num">{d.num}</span>
                <span className="dorsal-nombre">{d.nombre}</span>
              </Link>
            )
          })}
          <span className="atajos">Alt + 1 · 2 · 3 · 4 · 5</span>
        </nav>
        <div className="barra-usuario">
          <div>
            <div className="usuario-nombre">{usuario && ROLES[usuario.rol]}: {usuario?.nombre_completo}</div>
            <Reloj />
          </div>
          {puede('ADMIN') && (
            <Link to="/montos" className={`btn-salir${pathname.startsWith('/montos') ? ' activo' : ''}`} title="Montos de cuotas, profesores y seguro (Alt + M)">
              $ Montos
            </Link>
          )}
          {puede('ADMIN') && (
            <Link to="/usuarios" className={`btn-salir${pathname.startsWith('/usuarios') ? ' activo' : ''}`} title="Gestión de usuarios (Alt + U)">
              ⚙ Usuarios
            </Link>
          )}
          <button className="btn-salir" onClick={salir} title="Cerrar sesión">Salir</button>
          <img src={escudo} alt="Escudo CEF 18" className="barra-escudo" />
        </div>
      </header>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}

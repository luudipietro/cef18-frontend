import { useEffect, useRef, useState } from 'react'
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
  // En pantallas angostas los datos del usuario, Montos, Usuarios y Salir van en un menú desplegable
  // (se guarda en qué página se abrió: al cambiar de página queda cerrado)
  const [menuEn, setMenuEn] = useState<string | null>(null)
  const menu = menuEn === pathname
  const setMenu = (abrir: boolean) => setMenuEn(abrir ? pathname : null)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!menu) return
    const fuera = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuEn(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setMenuEn(null) } }
    document.addEventListener('pointerdown', fuera)
    window.addEventListener('keydown', esc, true)
    return () => { document.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', esc, true) }
  }, [menu])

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
        <div className="barra-derecha" ref={menuRef}>
        <button className="menu-boton" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="menu-usuario"
          aria-label="Menú del usuario">
          <span className="menu-iniciales" aria-hidden>{usuario?.nombre_completo.split(/[ ,]+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('')}</span>
          <span aria-hidden>{menu ? '✕' : '☰'}</span>
        </button>
        <div className={`barra-usuario${menu ? ' abierto' : ''}`} id="menu-usuario">
          <div className="barra-usuario-datos">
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
        </div>
        <img src={escudo} alt="" className="barra-escudo-movil" />
      </header>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}

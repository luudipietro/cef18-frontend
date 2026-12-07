import { Link, useLocation } from 'react-router-dom'

/** Pestañas del módulo 3: liquidaciones y profesores. */
export function SubnavProfes() {
  const { pathname } = useLocation()
  const enProfesores = pathname.startsWith('/profes/profesores')
  return (
    <nav className="subnav no-imprimir" aria-label="Pago a profesores">
      <Link to="/profes" className={`chip${enProfesores ? '' : ' on'}`}>Liquidaciones</Link>
      <Link to="/profes/profesores" className={`chip${enProfesores ? ' on' : ''}`}>Profesores y montos por cuota</Link>
    </nav>
  )
}

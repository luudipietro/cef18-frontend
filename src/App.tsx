import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useSesion } from './auth/AuthContext'
import { Layout } from './components/Layout'
import { Caja } from './views/Caja'
import { Cobro } from './views/Cobro'
import { Cobros } from './views/Cobros'
import { Comprobante } from './views/Comprobante'
import { Liquidacion } from './views/Liquidacion'
import { Liquidaciones } from './views/Liquidaciones'
import { Login } from './views/Login'
import { Montos } from './views/Montos'
import { Profesores } from './views/Profesores'
import { Reporte, Reportes } from './views/reportes/Reportes'
import { SocioForm } from './views/SocioForm'
import { Socios } from './views/Socios'
import { Usuarios } from './views/Usuarios'

function Protegida({ children }: { children: ReactNode }) {
  const { usuario } = useSesion()
  return usuario ? children : <Navigate to="/login" replace />
}

function SoloAdmin({ children }: { children: ReactNode }) {
  const { puede } = useSesion()
  return puede('ADMIN') ? children : <Navigate to="/socios" replace />
}

/** Módulo 3: lo usan el encargado de pagos y el administrador. */
function SoloPagos({ children }: { children: ReactNode }) {
  const { puede } = useSesion()
  return puede('ENCARGADO_PAGOS', 'ADMIN') ? children : (
    <section className="pagina proximamente">
      <div className="dorsal-gigante">3</div>
      <div>
        <h1>Pago a profesores</h1>
        <p>Este módulo lo usan el encargado de pagos y el administrador.</p>
      </div>
    </section>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Protegida><Layout /></Protegida>}>
            <Route path="/socios" element={<Socios />} />
            <Route path="/socios/nuevo" element={<SocioForm />} />
            <Route path="/socios/:id" element={<SocioForm />} />
            <Route path="/cobros" element={<Cobros />} />
            <Route path="/cobros/:socioId" element={<Cobro />} />
            <Route path="/comprobante/:cobroId" element={<Comprobante />} />
            <Route path="/profes" element={<SoloPagos><Liquidaciones /></SoloPagos>} />
            <Route path="/profes/liquidaciones/:id" element={<SoloPagos><Liquidacion /></SoloPagos>} />
            <Route path="/profes/profesores" element={<SoloPagos><Profesores /></SoloPagos>} />
            <Route path="/caja" element={<Caja />} />
            <Route path="/reportes" element={<Reportes />} />
            <Route path="/reportes/:clave" element={<Reporte />} />
            <Route path="/usuarios" element={<SoloAdmin><Usuarios /></SoloAdmin>} />
            <Route path="/montos" element={<SoloAdmin><Montos /></SoloAdmin>} />
          </Route>
          <Route path="*" element={<Navigate to="/socios" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

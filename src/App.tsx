import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useSesion } from './auth/AuthContext'
import { Layout } from './components/Layout'
import { Cobro } from './views/Cobro'
import { Comprobante } from './views/Comprobante'
import { Login } from './views/Login'
import { Proximamente } from './views/Proximamente'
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

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Protegida><Layout /></Protegida>}>
            <Route path="/socios" element={<Socios modo="socios" />} />
            <Route path="/socios/nuevo" element={<SocioForm />} />
            <Route path="/socios/:id" element={<SocioForm />} />
            <Route path="/cobros" element={<Socios modo="cobro" />} />
            <Route path="/cobros/:socioId" element={<Cobro />} />
            <Route path="/comprobante/:cobroId" element={<Comprobante />} />
            <Route path="/profes" element={<Proximamente modulo="profes" />} />
            <Route path="/caja" element={<Proximamente modulo="caja" />} />
            <Route path="/usuarios" element={<SoloAdmin><Usuarios /></SoloAdmin>} />
          </Route>
          <Route path="*" element={<Navigate to="/socios" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

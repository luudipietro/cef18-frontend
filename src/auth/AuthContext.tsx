import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, setToken } from '../api/client'
import type { Rol, Usuario } from '../api/tipos'

interface Sesion {
  usuario: Usuario | null
  ingresar: (username: string, password: string) => Promise<void>
  salir: () => void
  puede: (...roles: Rol[]) => boolean
}

const Ctx = createContext<Sesion | null>(null)
const CLAVE = 'cef18.usuario'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(() => {
    const s = localStorage.getItem(CLAVE)
    return s ? (JSON.parse(s) as Usuario) : null
  })

  const salir = useCallback(() => {
    setToken(null)
    localStorage.removeItem(CLAVE)
    setUsuario(null)
  }, [])

  useEffect(() => {
    window.addEventListener('cef18:sesion-vencida', salir)
    return () => window.removeEventListener('cef18:sesion-vencida', salir)
  }, [salir])

  const ingresar = async (username: string, password: string) => {
    const r = await api<{ access_token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST', body: { username, password },
    })
    setToken(r.access_token)
    localStorage.setItem(CLAVE, JSON.stringify(r.usuario))
    setUsuario(r.usuario)
  }

  const puede = (...roles: Rol[]) => !!usuario && roles.includes(usuario.rol)

  return <Ctx.Provider value={{ usuario, ingresar, salir, puede }}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSesion() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useSesion fuera de AuthProvider')
  return c
}

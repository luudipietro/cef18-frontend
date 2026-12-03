const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const CLAVE = 'cef18.token'

export class ApiError extends Error {
  status: number
  constructor(status: number, mensaje: string) {
    super(mensaje)
    this.status = status
  }
}

let token: string | null = localStorage.getItem(CLAVE)

export function setToken(t: string | null) {
  token = t
  if (t) localStorage.setItem(CLAVE, t)
  else localStorage.removeItem(CLAVE)
}

type Params = Record<string, string | number | boolean | undefined | null>

export async function api<T>(ruta: string, opciones: { method?: string; body?: unknown; params?: Params } = {}): Promise<T> {
  // BASE puede ser absoluta (desarrollo: http://localhost:8000) o relativa (producción: /api)
  const url = new URL(BASE + ruta, window.location.origin)
  for (const [k, v] of Object.entries(opciones.params ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  let res: Response
  try {
    res = await fetch(url, {
      method: opciones.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }
  if (res.status === 401 && token) {
    setToken(null)
    window.dispatchEvent(new Event('cef18:sesion-vencida'))
  }
  if (!res.ok) {
    let mensaje = `Error ${res.status}`
    try {
      const j = await res.json()
      if (typeof j.detail === 'string') mensaje = j.detail
      else if (Array.isArray(j.detail)) mensaje = j.detail.map((d: { msg: string }) => d.msg).join('. ')
    } catch { /* respuesta sin JSON */ }
    throw new ApiError(res.status, mensaje)
  }
  return res.json() as Promise<T>
}

const pesos = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const pesos2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const dinero = (n: number) => `$ ${pesos.format(n)}`
export const dinero2 = (n: number) => pesos2.format(n)

const dos = (n: number) => String(n).padStart(2, '0')

/** Fecha local de un Date en formato AAAA-MM-DD (toISOString usaría UTC). */
export const isoLocal = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`

/** Hora local HH:MM (24 hs). */
export const horaLocal = (d: Date) => `${dos(d.getHours())}:${dos(d.getMinutes())}`

/** Siempre dd/mm/aaaa, sin depender del idioma del navegador. Acepta 'AAAA-MM-DD' o una fecha y hora ISO. */
export const fecha = (iso: string | Date) => {
  if (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso)) return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** Años cumplidos a hoy, desde una fecha 'AAAA-MM-DD'. */
export const edad = (nacimiento: string) => {
  const hoy = new Date()
  const [a, m, d] = nacimiento.slice(0, 10).split('-').map(Number)
  return hoy.getFullYear() - a - (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d) ? 1 : 0)
}

/** dd/mm/aaaa hh:mm (24 hs). */
export const fechaHora = (iso: string | Date) => {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return `${fecha(d)} ${horaLocal(d)}`
}

export const iniciales = (nombre: string, apellido: string) =>
  `${nombre.trim()[0] ?? ''}${apellido.trim()[0] ?? ''}`.toUpperCase()

/** Redondeo a centavos para evitar errores de coma flotante en las sumas. */
export const centavos = (n: number) => Math.round(n * 100) / 100

export const MESES_CORTOS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre',
  'Octubre', 'Noviembre', 'Diciembre']

export const ROLES: Record<string, string> = {
  SECRETARIO: 'Secretario', ENCARGADO_PAGOS: 'Encargado de pagos', ADMIN: 'Administrador',
}

/** true si el foco está en un campo de texto (los atajos de una tecla no deben dispararse). */
export const escribiendo = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
}

/** Fecha local en formato AAAA-MM-DD (toISOString usaría UTC y en Argentina puede dar el día siguiente). */
export const hoyISO = () => isoLocal(new Date())

/** Suma días a una fecha AAAA-MM-DD. */
export const sumarDias = (iso: string, dias: number) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + dias)
  return isoLocal(d)
}

/** DNI con separador de miles y de millón: 50107919 → 50.107.919 */
export const dni = (valor: string) => {
  const d = valor.replace(/\D/g, '')
  return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Estado del seguro para mostrar: null si está todo pago. */
export const estadoSeguro = (pagadas: number, cuotas: number): { texto: string; clase: 'sin' | 'parcial' } | null => {
  if (cuotas === 0 || pagadas === 0) return { texto: 'SIN SEGURO', clase: 'sin' }
  if (pagadas < cuotas) return { texto: `SEG ${pagadas}/${cuotas}`, clase: 'parcial' }
  return null
}

/** '2026-12' → 'Diciembre 2026' */
export const nombrePeriodo = (periodo: string) => `${MESES[Number(periodo.slice(5, 7)) - 1]} ${periodo.slice(0, 4)}`

/** Estado de una liquidación: texto y clase del badge. */
export const ESTADO_LIQ: Record<string, { texto: string; clase: string }> = {
  BORRADOR: { texto: 'BORRADOR', clase: 'debe' },
  CERRADA: { texto: 'CERRADA', clase: 'ok' },
  ANULADA: { texto: 'ANULADA', clase: 'gris' },
}

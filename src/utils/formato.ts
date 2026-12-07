const pesos = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const pesos2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const dinero = (n: number) => `$ ${pesos.format(n)}`
export const dinero2 = (n: number) => pesos2.format(n)

export const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export const fecha = (iso: string) => new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('es-AR')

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
export const hoyISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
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

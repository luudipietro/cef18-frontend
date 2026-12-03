export type Rol = 'SECRETARIO' | 'ENCARGADO_PAGOS' | 'ADMIN'
export type EstadoCargo = 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'ANULADO'

export interface Usuario {
  id: number
  username: string
  rol: Rol
  nombre_completo: string
}

export interface Categoria { id: number; nombre: string; anio_referencia: number | null }
export interface Arancel { id: number; nombre: string; monto: number }
export interface MetodoPago { id: number; nombre: string; es_efectivo: boolean }
export interface Producto {
  id: number; nombre: string; tipo: string; precio_base: number
  permite_cuotas: boolean; cantidad_cuotas: number; precio_cuota: number | null
}
export interface Autorizante { id: number; nombre: string }

export interface SocioResumen {
  id: number; numero_socio: number; dni: string; nombre: string; apellido: string
  categoria: string; arancel: string; activo: boolean; deuda: number; temporada: string
  seguro_pagadas: number; seguro_cuotas: number
}

export interface Socio {
  id: number; numero_socio: number; dni: string; nombre: string; apellido: string
  fecha_nacimiento: string | null; genero: string | null; telefono: string | null
  direccion: string | null; email: string | null
  adulto_nombre: string | null; adulto_telefono: string | null; fecha_ingreso: string
  modalidad_seguro: 'UNICO' | 'CUOTAS'; activo: boolean; categoria: Categoria; arancel: Arancel
}

export interface Cargo {
  id: number; periodo: string | null; detalle: string; tipo: string; monto_total: number
  monto_aplicado: number; saldo: number; estado: EstadoCargo; fecha_generacion: string
  motivo_anulacion: string | null
}

export interface EstadoCuenta {
  socio: Socio; anio: number; temporada: string; deuda: number
  seguro_pagadas: number; seguro_cuotas: number
  pendientes: Cargo[]; cargos: Cargo[]
  cobros: { id: number; fecha_hora: string; monto_total: number; conceptos: string; estado: 'VIGENTE' | 'ANULADO'; usuario: string }[]
}

export interface Comprobante {
  numero: string; cobro_id: number; fecha_hora: string; socio_id: number; numero_socio: number
  socio: string; dni: string; categoria: string; arancel: string; atendio: string
  lineas: {
    cargo_id: number; concepto: string; monto_nominal: number; descuento_pct: number
    motivo_descuento: string | null; autorizado_por: string | null; monto_cobrado: number
  }[]
  pagos: { metodo: string; monto: number }[]
  total: number; total_en_letras: string
  estado: 'VIGENTE' | 'ANULADO'; motivo_anulacion: string | null; fecha_anulacion: string | null; anulado_por: string | null
}

export interface UsuarioAdmin {
  id: number; username: string; rol: Rol; activo: boolean; dni: string; nombre: string; apellido: string; es_socio: boolean
}

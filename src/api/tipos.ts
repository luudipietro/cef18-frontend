export type Rol = 'SECRETARIO' | 'ENCARGADO_PAGOS' | 'ADMIN'
export type EstadoCargo = 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'ANULADO'

export interface Usuario {
  id: number
  username: string
  rol: Rol
  nombre_completo: string
}

export interface Categoria { id: number; nombre: string; anio_referencia: number | null }
export interface Arancel { id: number; nombre: string; monto: number; monto_profesor: number }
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
  motivo_anulacion: string | null; arancel_id: number | null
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
  cambios_fecha: CambioFecha[]
}

export interface CambioFecha {
  fecha_anterior: string; fecha_nueva: string; motivo: string; al_registrar: boolean; usuario: string; fecha_hora: string
}

export interface CobroResumen {
  id: number; numero: string; fecha_hora: string; socio_id: number; numero_socio: number; socio: string
  conceptos: string; metodos: string; monto_total: number; estado: 'VIGENTE' | 'ANULADO'; atendio: string
  fecha_corregida: boolean
}

export interface ArancelAdmin {
  id: number; nombre: string; monto: number; monto_profesor: number; activo: boolean
  socios_activos: number; cuotas_pendientes: number
}

export interface Montos {
  aranceles: ArancelAdmin[]
  seguro: {
    id: number; nombre: string; precio_base: number; permite_cuotas: boolean; cantidad_cuotas: number
    precio_cuota: number | null; cargos_pendientes: number
  }
}

export interface UsuarioAdmin {
  id: number; username: string; rol: Rol; activo: boolean; dni: string; nombre: string; apellido: string; es_socio: boolean
}

export interface Asignacion {
  id: number; categoria_id: number; categoria: string; fecha_desde: string; fecha_hasta: string | null; vigente: boolean
}

export interface Profesor {
  id: number; dni: string; nombre: string; apellido: string; telefono: string | null; email: string | null
  fecha_alta: string; asignaciones: Asignacion[]; categorias_vigentes: string[]
}

export type EstadoLiquidacion = 'BORRADOR' | 'CERRADA' | 'ANULADA'

export interface LiquidacionResumen {
  id: number; periodo: string; fecha_desde: string; fecha_hasta: string; estado: EstadoLiquidacion; total: number
  cantidad_cuotas: number; generada_por: string; fecha_generacion: string; cerrada_por: string | null
  fecha_cierre: string | null
}

export interface LineaLiquidacion {
  arancel_id: number; arancel: string; cantidad_cuotas: number; monto_unitario: number; importe_bruto: number
  descuento: number; importe: number; total_cobrado: number
}

export interface CategoriaLiquidacion {
  categoria_id: number; categoria: string; profesores: string[]; lineas: LineaLiquidacion[]
  cantidad_cuotas: number; importe_bruto: number; descuento: number; importe: number
}

export interface AdelantoLiquidacion {
  id: number; fecha_hora: string; profesor_id: number; profesor: string; monto: number; detalle: string | null
}

export interface Liquidacion extends LiquidacionResumen {
  categorias: CategoriaLiquidacion[]; advertencias: string[]
  adelantos: AdelantoLiquidacion[]; total_adelantos: number; neto: number
  motivo_anulacion: string | null; anulada_por: string | null; fecha_anulacion: string | null
}

export interface CuotaLiquidada {
  cargo_id: number; socio_id: number; numero_socio: number; socio: string; categoria_id: number; categoria: string; arancel: string
  periodo: string; valor: number; cobrado: number; fecha_ultimo_cobro: string; importe: number
}

// ---------------------------------------------------------------- Caja diaria
export type ConceptoEgreso = 'GASTO' | 'ADELANTO' | 'DEVOLUCION'

export interface MovimientoCaja {
  tipo: 'COBRO' | 'EGRESO'; id: number; fecha_hora: string; monto: number; concepto: ConceptoEgreso | null
  descripcion: string; detalle: string | null; estado: string; motivo_anulacion: string | null; usuario: string | null
  anulable: boolean; descontado: boolean; fecha_registro: string | null
}

/** Una fila por concepto cobrado en el día (todos los medios de pago). */
export interface CobroDelDia {
  cobro_id: number; fecha_hora: string; socio_id: number; socio: string; numero_socio: number
  categoria: string; categoria_orden: number | null; concepto: string; concepto_orden: string
  importe: number; metodos: string; efectivo: boolean; estado: string; usuario: string | null
}

export interface CajaDia {
  fecha: string; es_hoy: boolean; estado: 'SIN_ABRIR' | 'ABIERTA' | 'CERRADA'
  fondo_inicial: number; ingresos: number; egresos: number; saldo: number
  abierta_por: string | null; fecha_apertura: string | null
  movimientos: MovimientoCaja[]
  cobros: CobroDelDia[]
  otros_medios: { metodo: string; cantidad: number; total: number }[]
  dias_sin_cerrar: string[]
  cierre: {
    efectivo_contado: number; saldo_esperado: number; diferencia: number; observacion: string | null
    cerrada_por: string | null; fecha_cierre: string; diferencia_actual: number
  } | null
  cambios_posteriores: { fecha_hora: string; usuario: string | null; monto: number; texto: string }[]
}

export interface Devolucion { id: number; fecha_hora: string; monto: number; detalle: string | null; estado: string; usuario: string | null }

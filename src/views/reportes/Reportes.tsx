import type { ComponentType } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import type { Rol } from '../../api/tipos'
import { useSesion } from '../../auth/AuthContext'
import { ReporteCaja, ReporteCuotas, ReporteEgresos, ReporteIngresos, ReporteLiquidaciones } from './DeDinero'
import { ReporteDeudores, ReportePlanilla, ReporteSeguros } from './DeSocios'

const TODOS: Rol[] = ['SECRETARIO', 'ENCARGADO_PAGOS', 'ADMIN']
const FINANZAS: Rol[] = ['ENCARGADO_PAGOS', 'ADMIN']

interface Definicion { clave: string; titulo: string; texto: string; roles: Rol[]; componente: ComponentType; grupo: string }

/** Los reportes del módulo 5 (RF-14, RF-21). Los de socios los ven todos; los de la plata, encargado y administrador. */
const REPORTES: Definicion[] = [
  { clave: 'seguros', grupo: 'Socios', titulo: 'Seguros para la aseguradora', roles: TODOS, componente: ReporteSeguros,
    texto: 'Socios que pagaron el seguro entre dos fechas, con DNI y fecha de nacimiento, para enviar cada semana.' },
  { clave: 'deudores', grupo: 'Socios', titulo: 'Deudores', roles: TODOS, componente: ReporteDeudores,
    texto: 'Socios activos que deben cuotas o el seguro, por categoría, con el adulto responsable y su teléfono.' },
  { clave: 'planilla', grupo: 'Socios', titulo: 'Planilla por categoría', roles: TODOS, componente: ReportePlanilla,
    texto: 'Una hoja por categoría con los 12 meses de cada socio y su seguro, para el profesor.' },
  { clave: 'cuotas', grupo: 'Cobros', titulo: 'Cuotas cobradas por período', roles: FINANZAS, componente: ReporteCuotas,
    texto: 'Cantidad e importe de cuotas cobradas por categoría entre dos fechas, por período de cierre, por mes o en total.' },
  { clave: 'ingresos', grupo: 'Cobros', titulo: 'Ingresos por forma de pago', roles: FINANZAS, componente: ReporteIngresos,
    texto: 'Lo cobrado entre dos fechas: cuotas y seguros, efectivo, transferencia y débito.' },
  { clave: 'liquidaciones', grupo: 'Profesores y caja', titulo: 'Histórico de liquidaciones', roles: FINANZAS, componente: ReporteLiquidaciones,
    texto: 'Lo liquidado a profesores por categoría en cada liquidación cerrada, con los adelantos por profesor y el neto pagado.' },
  { clave: 'caja', grupo: 'Profesores y caja', titulo: 'Resumen de caja', roles: FINANZAS, componente: ReporteCaja,
    texto: 'Un renglón por día: fondo, ingresos en efectivo, egresos, saldo, arqueo y diferencias.' },
  { clave: 'egresos', grupo: 'Profesores y caja', titulo: 'Egresos por concepto', roles: FINANZAS, componente: ReporteEgresos,
    texto: 'Gastos, adelantos a profesores y devoluciones entre dos fechas, con subtotales por concepto.' },
]

/** Módulo 5: lista de reportes disponibles para el rol. */
export function Reportes() {
  const { puede } = useSesion()
  const visibles = REPORTES.filter((r) => puede(...r.roles))
  const grupos = [...new Set(visibles.map((r) => r.grupo))]
  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>Reportes</h1>
        <p className="ayuda">Se ven en pantalla, se imprimen o guardan como PDF (Ctrl P) y se descargan en Excel</p>
      </div>
      {grupos.map((g) => (
        <section key={g} className="reportes-grupo">
          <h2>{g}</h2>
          <div className="reportes-grilla">
            {visibles.filter((r) => r.grupo === g).map((r) => (
              <Link key={r.clave} to={`/reportes/${r.clave}`} className="reporte-tarjeta">
                <span className="reporte-num">5.{REPORTES.indexOf(r) + 1}</span>
                <strong>{r.titulo}</strong>
                <span>{r.texto}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </section>
  )
}

/** Un reporte: si el rol no lo puede ver, vuelve a la lista. */
export function Reporte() {
  const { clave } = useParams()
  const { puede } = useSesion()
  const r = REPORTES.find((x) => x.clave === clave)
  if (!r || !puede(...r.roles)) return <Navigate to="/reportes" replace />
  const Componente = r.componente
  return <Componente />
}

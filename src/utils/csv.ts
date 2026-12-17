/*
 * Descarga de reportes en CSV para abrir con Excel (configuración regional de Argentina):
 * separador «;», coma decimal, fechas dd/mm/aaaa y BOM UTF-8 para que se vean bien las tildes y la ñ.
 */

export type Celda = string | number | null | undefined

function texto(v: Celda): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ',')
  const s = /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Arma el CSV y lo descarga con el nombre dado (sin extensión). */
export function descargarCsv(nombre: string, encabezados: string[], filas: Celda[][]) {
  const lineas = [encabezados, ...filas].map((f) => f.map(texto).join(';'))
  const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${nombre}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

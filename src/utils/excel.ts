/*
 * Planilla de Excel (.xlsx) armada en el navegador, sin librerías: un .xlsx es un ZIP con unos XML.
 * Una sola hoja, encabezado en negrita con filtro, primera fila fija, números como números, importes con
 * separador de miles y fechas como fechas (dd/mm/aaaa).
 */

export type TipoCelda = 'texto' | 'numero' | 'dinero' | 'fecha'
export interface ColumnaExcel { titulo: string; tipo?: TipoCelda }
export type ValorCelda = string | number | null | undefined

const ESTILO: Record<TipoCelda, number> = { texto: 0, numero: 2, dinero: 3, fecha: 4 }  // índices de cellXfs

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  // Caracteres de control no permitidos en XML
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')

const letra = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : letra(Math.floor(i / 26) - 1) + letra(i % 26))

/** 'AAAA-MM-DD' → número de serie de Excel. */
const serieFecha = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return (Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000
}

function celda(ref: string, v: ValorCelda, tipo: TipoCelda): string {
  if (v === null || v === undefined || v === '') return ''
  if (tipo === 'fecha' && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return `<c r="${ref}" s="${ESTILO.fecha}"><v>${serieFecha(v)}</v></c>`
  if (tipo !== 'texto' && tipo !== 'fecha' && v !== '' && !Number.isNaN(Number(v))) return `<c r="${ref}" s="${ESTILO[tipo]}"><v>${Number(v)}</v></c>`
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(String(v))}</t></is></c>`
}

function hoja(columnas: ColumnaExcel[], filas: ValorCelda[][]): string {
  const anchos = columnas.map((c, i) => {
    const largo = Math.max(c.titulo.length, ...filas.map((f) => (f[i] === null || f[i] === undefined ? 0 : String(f[i]).length)))
    return Math.min(Math.max(largo + 2, c.tipo === 'fecha' ? 12 : 8), 60)
  })
  const ultima = `${letra(columnas.length - 1)}${filas.length + 1}`
  const encabezado = `<row r="1">${columnas.map((c, i) => `<c r="${letra(i)}1" t="inlineStr" s="1"><is><t>${xml(c.titulo)}</t></is></c>`).join('')}</row>`
  const cuerpo = filas.map((f, n) => `<row r="${n + 2}">${columnas.map((c, i) => celda(`${letra(i)}${n + 2}`, f[i], c.tipo ?? 'texto')).join('')}</row>`).join('')
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    + `<cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${encabezado}${cuerpo}</sheetData>`
    + (filas.length ? `<autoFilter ref="A1:${ultima}"/>` : '')
    + '</worksheet>'
}

const ESTILOS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>'
  + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
  + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
  + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="5">'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
  + '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

function libro(nombreHoja: string) {
  const hojaNombre = xml(nombreHoja.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31) || 'Reporte')
  return {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '</Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + '</Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + `<sheets><sheet name="${hojaNombre}" sheetId="1" r:id="rId1"/></sheets>`
      + '</workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + '</Relationships>',
    'xl/styles.xml': ESTILOS,
  } as Record<string, string>
}

// ---------------------------------------------------------------- ZIP sin compresión (método «stored»)

const TABLA_CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(datos: Uint8Array) {
  let c = 0xffffffff
  for (const b of datos) c = TABLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function zip(archivos: Record<string, string>): Blob {
  const cod = new TextEncoder()
  const partes: Uint8Array[] = []
  const central: Uint8Array[] = []
  let desplazamiento = 0
  for (const [nombre, contenido] of Object.entries(archivos)) {
    const n = cod.encode(nombre)
    const d = cod.encode(contenido)
    const crc = crc32(d)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true)
    local.setUint16(8, 0, true); local.setUint32(14, crc, true); local.setUint32(18, d.length, true)
    local.setUint32(22, d.length, true); local.setUint16(26, n.length, true)
    partes.push(new Uint8Array(local.buffer), n, d)
    const cd = new DataView(new ArrayBuffer(46))
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true)
    cd.setUint32(16, crc, true); cd.setUint32(20, d.length, true); cd.setUint32(24, d.length, true)
    cd.setUint16(28, n.length, true); cd.setUint32(42, desplazamiento, true)
    central.push(new Uint8Array(cd.buffer), n)
    desplazamiento += 30 + n.length + d.length
  }
  const tamCentral = central.reduce((s, p) => s + p.length, 0)
  const fin = new DataView(new ArrayBuffer(22))
  const cantidad = Object.keys(archivos).length
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, cantidad, true); fin.setUint16(10, cantidad, true)
  fin.setUint32(12, tamCentral, true); fin.setUint32(16, desplazamiento, true)
  return new Blob([...partes, ...central, new Uint8Array(fin.buffer)] as BlobPart[],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** Arma el .xlsx y lo descarga con el nombre dado (sin extensión). */
export function descargarExcel(nombre: string, hojaNombre: string, columnas: ColumnaExcel[], filas: ValorCelda[][]) {
  const archivos = libro(hojaNombre)
  archivos['xl/worksheets/sheet1.xml'] = hoja(columnas, filas)
  const url = URL.createObjectURL(zip(archivos))
  const a = document.createElement('a')
  a.href = url
  a.download = `${nombre}.xlsx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

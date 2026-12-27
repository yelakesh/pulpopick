import { jsPDF } from 'jspdf'
import emblem from '../assets/parte-emblema.jpg?inline'
import type { Parte } from './parte'

// Draws the report following design/imagenes/Plantilla de Parte de Incidencias — PulpoPick.pdf. The
// measurements are the template's, in CSS pixels on an A4 page. Loaded only when a report is made.

const DARK = '#1a262d'
const LIME = '#8ce62e'
const GREEN = '#39a935'
const GREY = '#64748b'
const TEXT = '#475569'
const LINE = '#cbd5e1'
const SHADE = '#f8fafc'

const LEFT = 68
const RIGHT = 726
const WIDTH = RIGHT - LEFT
const TOP = 68
/** Nothing but the footer goes below this. */
const BOTTOM = 1030
const LINE_HEIGHT = 16
const COLUMNS = [
  { title: '#', x: 68, width: 46 },
  { title: 'Fecha', x: 114, width: 92 },
  { title: 'Hora', x: 206, width: 72 },
  { title: 'Ruta', x: 278, width: 145 },
  { title: 'Descripción de la incidencia', x: 423, width: 223 },
  { title: 'Estado', x: 646, width: 80 },
]
const HEAD_HEIGHT = 33
const MIN_ROW_HEIGHT = 53

type Style = { size: number; color: string; bold?: boolean; align?: 'left' | 'right' | 'center'; spacing?: number }

export function drawParte(parte: Parte): Blob {
  const pdf = new jsPDF({ unit: 'px', format: 'a4', hotfixes: ['px_scaling'], compress: true })
  pdf.setProperties({ title: `Parte de incidencias ${parte.ref}`, creator: 'PulpoPick' })
  pdf.setLanguage('es-ES')

  function setFont({ size, bold }: Pick<Style, 'size' | 'bold'>) {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal')
    // Font sizes are always in points.
    pdf.setFontSize(size * 0.75)
  }

  function write(text: string, x: number, y: number, style: Style) {
    setFont(style)
    pdf.setTextColor(style.color)
    // jsPDF leaves the letter spacing out when it aligns to the right.
    const extra = style.align === 'right' ? (style.spacing ?? 0) * (text.length - 1) : 0
    pdf.text(text, x - extra, y, { align: style.align, charSpace: style.spacing })
  }

  function wrap(text: string, width: number, size: number, bold = false): string[] {
    if (!text) return []
    setFont({ size, bold })
    return pdf.splitTextToSize(text, width) as string[]
  }

  function fill(x: number, y: number, w: number, h: number, color: string) {
    pdf.setFillColor(color)
    pdf.rect(x, y, w, h, 'F')
  }

  function box(x: number, y: number, w: number, h: number, color = '#ffffff') {
    pdf.setFillColor(color)
    pdf.setDrawColor(LINE)
    pdf.setLineWidth(1)
    pdf.rect(x, y, w, h, 'FD')
  }

  function section(title: string, y: number): number {
    write(title, LEFT, y + 11, { size: 16, color: DARK, bold: true, spacing: 0.5 })
    fill(LEFT, y + 20, WIDTH, 2, LIME)
    return y + 31
  }

  function newPage(): number {
    pdf.addPage()
    return TOP
  }

  // Header
  pdf.addImage(emblem, 'JPEG', LEFT + 7, TOP + 6, 44, 44)
  // After the picture, whose white corners would cover it.
  pdf.setDrawColor('#e2e8f0')
  pdf.setLineWidth(1)
  pdf.circle(LEFT + 29, TOP + 29, 29, 'S')
  write('Pulpo', 140, 95, { size: 27, color: DARK, bold: true })
  setFont({ size: 27, bold: true })
  write('Pick', 140 + pdf.getTextWidth('Pulpo'), 95, { size: 27, color: GREEN, bold: true })
  write('GRABACIÓN DE RUTAS', 140, 117, { size: 12, color: GREY, bold: true, spacing: 0.9 })
  write('PARTE DE INCIDENCIAS', RIGHT, 94, { size: 17, color: DARK, bold: true, align: 'right', spacing: 0.5 })
  write(`Ref.: ${parte.ref}  |  Fecha de emisión: ${parte.fecha}`, RIGHT, 113, { size: 12.5, color: GREY, align: 'right' })
  fill(LEFT, 140, WIDTH, 3, DARK)

  // 1. General data: each row as tall as its longest answer.
  let y = section('1. DATOS GENERALES DEL REPORTE', 165)
  const general = [
    ['Reportado por', parte.autores, 'Fecha del reporte', parte.fecha],
    ['Ruta principal', parte.ruta, 'Total de incidencias', String(parte.filas.length)],
  ]
  if (parte.jornada) general.push(['Fecha de la ruta', parte.jornada.fecha, 'Paradas recogidas', parte.jornada.recogidas])
  for (const [label, value, label2, value2] of general) {
    const lines = wrap(value, 164, 13)
    const height = Math.max(32, lines.length * LINE_HEIGHT + 16)
    box(LEFT, y, 144, height, SHADE)
    box(212, y, 184, height)
    box(396, y, 145, height, SHADE)
    box(541, y, 185, height)
    write(label, LEFT + 11, y + 21, { size: 13, color: DARK, bold: true })
    lines.forEach((line, i) => write(line, 223, y + 21 + i * LINE_HEIGHT, { size: 13, color: TEXT }))
    write(label2, 407, y + 21, { size: 13, color: DARK, bold: true })
    write(value2, 552, y + 21, { size: 13, color: TEXT })
    y += height
  }

  // 2. One row per incident. The head of the table is repeated on every page.
  function tableHead(top: number): number {
    fill(LEFT, top, WIDTH, HEAD_HEIGHT, DARK)
    for (const { title, x } of COLUMNS) write(title, x + 11, top + 21, { size: 12.5, color: '#ffffff', bold: true })
    return top + HEAD_HEIGHT
  }

  y = tableHead(section('2. REGISTRO DE INCIDENCIAS', y + 22) + 4)
  if (parte.filas.length === 0) {
    box(LEFT, y, WIDTH, MIN_ROW_HEIGHT)
    write('Sin incidencias en esta ruta.', LEFT + 11, y + 30, { size: 13, color: DARK })
    y += MIN_ROW_HEIGHT
  }
  parte.filas.forEach((fila, index) => {
    const [, , , ruta, descripcion] = COLUMNS
    const routeLines = wrap(fila.ruta, ruta.width - 20, 12.5)
    const typeLines = wrap(fila.tipo, descripcion.width - 20, 12.5, true)
    const detailLines = [...wrap(fila.parada, descripcion.width - 20, 12.5), ...wrap(fila.nota, descripcion.width - 20, 12.5)]
    const height = Math.max(MIN_ROW_HEIGHT, Math.max(routeLines.length, typeLines.length + detailLines.length) * LINE_HEIGHT + 16)
    if (y + height > BOTTOM) y = tableHead(newPage())

    for (const { x, width } of COLUMNS) box(x, y, width, height, index % 2 ? SHADE : '#ffffff')
    const first = y + 20
    const cell = { size: 12.5, color: DARK }
    write(String(index + 1).padStart(2, '0'), LEFT + 23, first, { ...cell, align: 'center' })
    write(fila.fecha, COLUMNS[1].x + 11, first, cell)
    write(fila.hora, COLUMNS[2].x + 11, first, cell)
    routeLines.forEach((line, i) => write(line, ruta.x + 10, first + i * LINE_HEIGHT, cell))
    typeLines.forEach((line, i) => write(line, descripcion.x + 10, first + i * LINE_HEIGHT, { ...cell, bold: true }))
    detailLines.forEach((line, i) => write(line, descripcion.x + 10, first + (typeLines.length + i) * LINE_HEIGHT, cell))
    write(fila.estado, COLUMNS[5].x + 7, first, { size: 11.5, color: DARK, bold: fila.estado === 'Sin recoger' })
    y += height
  })

  // 3. Notes: an empty box to fill in by hand when nothing was written.
  y += 24
  let pending = wrap(parte.observaciones, WIDTH - 36, 13)
  const wanted = Math.max(97, pending.length * LINE_HEIGHT + 50)
  if (y + 31 + Math.min(wanted, 400) > BOTTOM) y = newPage()
  y = section('3. OBSERVACIONES ADICIONALES', y)
  for (;;) {
    const fits = Math.max(1, Math.floor((BOTTOM - y - 50) / LINE_HEIGHT))
    const lines = pending.slice(0, fits)
    pending = pending.slice(fits)
    const height = Math.max(97, lines.length * LINE_HEIGHT + 50)
    box(LEFT, y, WIDTH, height, SHADE)
    fill(LEFT, y, 4, height, GREEN)
    write('Notas / Acciones inmediatas:', LEFT + 18, y + 26, { size: 15, color: DARK, bold: true })
    lines.forEach((line, i) => write(line, LEFT + 18, y + 48 + i * LINE_HEIGHT, { size: 13, color: DARK }))
    if (pending.length === 0) break
    y = newPage()
  }

  // Footer, at the end because only now is it known how many pages there are.
  const pages = pdf.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page)
    fill(LEFT, 1053, WIDTH, 1, '#e2e8f0')
    write(`PulpoPick — Parte de Incidencias ${parte.ref}`, LEFT, 1080, { size: 11.5, color: GREY })
    write(`Página ${page} de ${pages}`, RIGHT, 1080, { size: 11.5, color: GREY, align: 'right' })
  }
  return pdf.output('blob')
}

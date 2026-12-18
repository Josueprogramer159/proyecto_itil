import { days, shiftDay } from '../domain.js'
import { S } from './state.js'
import { e, notice } from './model.js'
import { activities } from '../domain.js'
import { taskClass, teamName, pretty, isMine } from './timeline.js'
import { access } from './evidence.js'

const encoder = new TextEncoder()

export function schedulePrint(rows) {
  if (!rows.length) return 'Sin actividades.'
  const start = rows.map(t => t.start).sort()[0], end = rows.map(t => t.end).sort().at(-1)
  const length = days(start, end) + 1
  return '<p>' + pretty(start) + ' — ' + pretty(end) + ' · ' + rows.length + ' actividades</p><table><tr><th>Actividad</th><th>Responsable</th><th>Fechas previstas</th><th>Gantt</th><th>Estado</th></tr>' +
    rows.map(t => '<tr><td>' + t.id + ' · ' + e(t.title) + '</td><td>' + e(teamName(t.owner)) + '</td><td>' + pretty(t.start) + ' — ' + pretty(t.end) + '</td><td><div class="printTrack"><i class="' + taskClass(t) + '" style="left:' + 100 * days(start, t.start) / length + '%;width:' + 100 * t.length / length + '%"></i></div></td><td>' + t.state + ' · ' + t.pct + '%</td></tr>').join('') + '</table>'
}

export function scheduleRows(rows) {
  return [['Código', 'Actividad', 'Fase', 'Responsable', 'Supervisor', 'Prioridad', 'Inicio original', 'Fin original', 'Inicio', 'Fin', 'Inicio registrado', 'Fin registrado', 'Duración (días)', 'Retraso (días)', 'Avance (%)', 'Estado', 'Depende de', 'Observaciones', 'Expediente'],
    ...rows.map(t => [t.id, t.title, t.phase, t.owner, t.supervisor, t.priority, t.baseStart, t.baseEnd, t.start, t.end, t.began, t.finished, t.length, t.delay, t.pct, t.state, t.after, t.notes, S.a.id])]
}

function calendarFile(rows) {
  const clean = x => x.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&').replace(/\r/g, '')
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z'
  const fold = line => {
    let n = 0, result = ''
    for (const char of line) {
      const width = encoder.encode(char).length
      if (n + width > 75) { result += '\r\n '; n = 1 }
      result += char; n += width
    }
    return result
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Traza//Agenda//ES', ...rows.flatMap(t => [
    'BEGIN:VEVENT', 'UID:' + clean(S.a.id) + '-' + t.id + '@traza.local', 'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + t.start.replaceAll('-', ''), 'DTEND;VALUE=DATE:' + shiftDay(t.end, 1).replaceAll('-', ''),
    'SUMMARY:' + clean(t.id + ' · ' + t.title), 'DESCRIPTION:' + clean(teamName(t.owner) + ' · ' + t.state + ' · ' + t.notes), 'END:VEVENT'
  ]), 'END:VCALENDAR', ''].map(fold).join('\r\n')
}

// Contenedor ZIP sin compresión para los archivos XML de un libro de Excel.
function zipXml(files) {
  const data = [], directory = []
  const block = n => new Uint8Array(n)
  const set = (arr, offset, value, length = 4) => new DataView(arr.buffer)['setUint' + length * 8](offset, value, true)
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const file = encoder.encode(name), body = encoder.encode(text)
    let crc = -1
    for (const b of body) {
      crc ^= b
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
    }
    const header = block(30), entry = block(46)
    set(header, 0, 0x04034b50); set(header, 4, 20, 2); set(header, 12, 33, 2)
    set(header, 14, ~crc); set(header, 18, body.length); set(header, 22, body.length); set(header, 26, file.length, 2)
    set(entry, 0, 0x02014b50); set(entry, 4, 20, 2); entry.set(header.slice(4), 6); set(entry, 42, offset)
    data.push(header, file, body); directory.push(entry, file)
    offset += header.length + file.length + body.length
  }
  const end = block(22)
  set(end, 0, 0x06054b50); set(end, 8, directory.length / 2, 2); set(end, 10, directory.length / 2, 2)
  set(end, 12, directory.reduce((n, x) => n + x.length, 0)); set(end, 16, offset)
  return new Blob([...data, ...directory, end])
}

function excelFile(values) {
  const ns = 'http://schemas.openxmlformats.org/', rel = ns + 'officeDocument/2006/relationships'
  const sheet = ns + 'spreadsheetml/2006/main'
  const relationship = (type, target) => '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/' + type + '" Target="' + target + '"/></Relationships>'
  const content = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const rows = values.map((row, i) => '<row r="' + (i + 1) + '">' + row.map(v => typeof v === 'number' ? '<c><v>' + v + '</v></c>' : '<c t="inlineStr"><is><t xml:space="preserve">' + e(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '') + '</t></is></c>').join('') + '</row>').join('')
  return zipXml({
    '[Content_Types].xml': '<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="' + content + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + content + 'worksheet+xml"/></Types>',
    '_rels/.rels': relationship('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml': '<workbook xmlns="' + sheet + '" xmlns:r="' + rel + '"><sheets><sheet name="Cronograma" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': relationship('worksheet', 'worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="' + sheet + '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="12" customWidth="1"/><col min="2" max="2" width="45" customWidth="1"/><col min="3" max="19" width="22" customWidth="1"/></cols><sheetData>' + rows + '</sheetData><autoFilter ref="A1:S' + values.length + '"/></worksheet>'
  })
}

export async function exportTasks(format) {
  const rows = activities(S.a).filter(t => !S.mine || isMine(t))
  if (!rows.length) return notice('No hay actividades en la selección.')
  if (!await access('schedule')) return
  if (format === 'PDF') return window.print()
  const name = 'Cronograma-' + S.a.id.slice(0, 8)
  if (format === 'ICS') return download(calendarFile(rows), name + '.ics')
  const values = scheduleRows(rows)
  if (format === 'Excel') return download(excelFile(values), name + '.xlsx')
  const quote = x => '"' + String(x).replace(/^\s*[=+@-]/, "'$&").replaceAll('"', '""') + '"'
  download('\ufeff' + values.map(row => row.map(quote).join(';')).join('\r\n'), name + '.csv')
}

import { download } from './evidence.js'

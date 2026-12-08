// CSV building and download helpers (RFC 4180 style, UTF-8 with BOM for Excel)

// Cells starting with these characters are interpreted as formulas by
// spreadsheet apps (CSV/formula injection), so they get a leading quote.
const FORMULA_TRIGGERS = ['=', '+', '-', '@', '\t', '\r']

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  if (typeof value !== 'number' && FORMULA_TRIGGERS.includes(text.charAt(0))) {
    text = `'${text}`
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`
  }
  return text
}

// columns: [{ header: string, value: (row) => any }]
export function buildCsv(rows, columns) {
  const lines = [columns.map((col) => escapeCsvCell(col.header)).join(',')]
  for (const row of rows) {
    lines.push(columns.map((col) => escapeCsvCell(col.value(row))).join(','))
  }
  return lines.join('\r\n') + '\r\n'
}

export function downloadCsv(filename, csvText) {
  // The BOM makes Excel open the file as UTF-8 (needed for Japanese text).
  const blob = new Blob(['﻿', csvText], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

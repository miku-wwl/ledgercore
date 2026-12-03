import type { PayrollItemInput } from '@/api/client'

const AMOUNT_PATTERN = /^(?:0|[1-9][0-9]*)\.[0-9]{2}$/
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"'
        index++
      } else if (quoted) {
        quoted = false
      } else if (field.length === 0) {
        quoted = true
      } else {
        throw new Error('A quote must wrap an entire CSV field.')
      }
    } else if (character === ',' && !quoted) {
      row.push(field)
      field = ''
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index++
      row.push(field)
      if (row.some((value) => value.trim())) rows.push(row)
      row = []
      field = ''
    } else {
      field += character
    }
  }
  if (quoted) throw new Error('The CSV file contains an unclosed quoted field.')
  row.push(field)
  if (row.some((value) => value.trim())) rows.push(row)
  return rows
}

export function parsePayrollCsv(text: string): PayrollItemInput[] {
  const rows = parseCsv(text.replace(/^\uFEFF/, ''))
  if (rows.length === 0) throw new Error('The CSV file is empty.')
  const first = rows[0].map((value) => value.trim().toLowerCase())
  const hasHeader =
    first[0] === 'employeereference' || first[0] === 'employee reference'
  const dataRows = hasHeader ? rows.slice(1) : rows
  if (dataRows.length === 0 || dataRows.length > 1_000) {
    throw new Error('Import between 1 and 1,000 payroll rows at a time.')
  }
  return dataRows.map((row, index) => {
    if (row.length !== 4)
      throw new Error(
        `Row ${index + (hasHeader ? 2 : 1)} must contain four columns.`
      )
    const [employeeReference, employeeName, payeeAccountId, amount] = row.map(
      (value) => value.trim()
    )
    if (!employeeReference || employeeReference.length > 80) {
      throw new Error(
        `Row ${index + (hasHeader ? 2 : 1)} needs an employee reference (1–80 characters).`
      )
    }
    if (!employeeName || employeeName.length > 120) {
      throw new Error(
        `Row ${index + (hasHeader ? 2 : 1)} needs an employee name (1–120 characters).`
      )
    }
    if (!UUID_PATTERN.test(payeeAccountId)) {
      throw new Error(
        `Row ${index + (hasHeader ? 2 : 1)} has an invalid payee account UUID.`
      )
    }
    if (!AMOUNT_PATTERN.test(amount) || amount === '0.00') {
      throw new Error(
        `Row ${index + (hasHeader ? 2 : 1)} needs a positive NZD amount with two decimal places.`
      )
    }
    return { employeeReference, employeeName, payeeAccountId, amount }
  })
}

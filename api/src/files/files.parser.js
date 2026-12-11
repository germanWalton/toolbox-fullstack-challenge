import { parse } from 'csv-parse/sync'

const HEADER = 'file,text,number,hex'
const COLUMN_COUNT = 4
// parseInt('18966o') returns 18966 and Number('') returns 0, so the whole text
// is validated before converting it. Leading zeros are allowed (07857017).
const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/
const HEX_PATTERN = /^[0-9a-f]{32}$/i

// Turns the text of a downloaded CSV file into its valid lines. An invalid
// line is discarded on its own: the rest of the file is kept.
export function parseFileLines (text) {
  // CRLF, LF or a lone CR (classic Mac): any of them ends a line
  const rows = text.split(/\r\n|\n|\r/).filter(row => row.trim() !== '')
  if (rows[0] === HEADER) rows.shift()

  return rows.map(toLine).filter(line => line !== null)
}

function toLine (row) {
  const fields = tokenize(row)
  if (fields === null || fields.length !== COLUMN_COUNT) return null

  const [file, text, number, hex] = fields
  const isValid = file !== '' && text !== '' && isValidNumber(number) && HEX_PATTERN.test(hex)
  return isValid ? { text, number: Number(number), hex } : null
}

// Each line is tokenized on its own: parsing the whole file at once would let
// one unclosed quote swallow every line after it.
function tokenize (row) {
  try {
    const [fields] = parse(row)
    return fields
  } catch {
    return null
  }
}

function isValidNumber (value) {
  if (!NUMBER_PATTERN.test(value)) return false
  // The integer part, decimals included, must be a safe integer: beyond 2^53
  // Number() rounds without saying so, and a huge value becomes Infinity, which
  // JSON writes as null
  return Number.isSafeInteger(Math.trunc(Number(value)))
}

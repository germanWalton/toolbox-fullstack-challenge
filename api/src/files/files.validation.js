import { ValidationError } from '../shared/http/validation-error.js'

// No leading dot, no slashes, .csv only. A whitelist, because encoding is not
// enough: "..", once encoded, is still "..", and the external API URL would
// point somewhere else. Letters in any alphabet (with their accent marks),
// digits and inner spaces are allowed, because /files/list answers names as the
// external API lists them, and the filter must accept each one. The first
// character cannot be a dot or a space.
const FILE_NAME_PATTERN = /^[\p{L}\p{M}\p{N}_-][\p{L}\p{M}\p{N}_. -]*\.csv$/iu

// Pure: the rule is tested as a table of inputs and outputs, with no req or res.
export function parseFilesQuery (query) {
  const { fileName } = query
  // Absent means no filter. Empty is not the same: it gets its own 400 below.
  if (fileName === undefined) return { fileName: undefined }

  // Express's query parser returns an array for ?fileName=a&fileName=b and an
  // object for ?fileName[x]=1
  if (typeof fileName !== 'string') throw new ValidationError('fileName must be sent once, as plain text')
  if (fileName.trim() === '') throw new ValidationError('fileName must not be empty')
  if (!FILE_NAME_PATTERN.test(fileName)) {
    throw new ValidationError('fileName must be a .csv file name, without slashes or a leading dot')
  }
  return { fileName }
}

// Thin: it only runs the rule and hands the result to the route handler
export function validateFilesQuery (req, res, next) {
  try {
    res.locals.filesQuery = parseFilesQuery(req.query)
    next()
  } catch (error) {
    next(error)
  }
}

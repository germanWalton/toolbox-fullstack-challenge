import { expect } from 'chai'
import { parseFilesQuery } from '../../src/files/files.validation.js'
import { ValidationError } from '../../src/shared/http/validation-error.js'

const ONCE_AS_TEXT = 'fileName must be sent once, as plain text'
const NOT_EMPTY = 'fileName must not be empty'
const CSV_NAME = 'fileName must be a .csv file name, without slashes or a leading dot'

describe('parseFilesQuery', () => {
  const accepted = [
    ['no fileName: no filter', {}, { fileName: undefined }],
    ['a CSV file name', { fileName: 'test3.csv' }, { fileName: 'test3.csv' }],
    ['upper case extension', { fileName: 'TEST3.CSV' }, { fileName: 'TEST3.CSV' }],
    ['dashes, underscores and inner dots', { fileName: 'my-file_v1.2.csv' }, { fileName: 'my-file_v1.2.csv' }],
    // /files/list returns whatever the external API lists, so /files/data must
    // accept the same kind of names
    ['inner spaces', { fileName: 'ciudad nueva.csv' }, { fileName: 'ciudad nueva.csv' }],
    ['accented letters', { fileName: 'año_ñandú-é.csv' }, { fileName: 'año_ñandú-é.csv' }],
    ['an accent sent as a combining mark', { fileName: 'cafe\u0301.csv' }, { fileName: 'cafe\u0301.csv' }],
    ['unknown parameters are ignored', { fileName: 'test3.csv', page: '2' }, { fileName: 'test3.csv' }]
  ]
  for (const [name, query, expected] of accepted) {
    it(`accepts ${name}`, () => {
      expect(parseFilesQuery(query)).to.deep.equal(expected)
    })
  }

  const rejected = [
    ['repeated, which arrives as an array', { fileName: ['a.csv', 'b.csv'] }, ONCE_AS_TEXT],
    ['with brackets, which arrives as an object', { fileName: { x: '1' } }, ONCE_AS_TEXT],
    ['empty, which is not the same as absent', { fileName: '' }, NOT_EMPTY],
    ['only spaces', { fileName: '   ' }, NOT_EMPTY],
    ['..', { fileName: '..' }, CSV_NAME],
    ['a path going up', { fileName: '../x.csv' }, CSV_NAME],
    ['a path with a slash', { fileName: 'a/b.csv' }, CSV_NAME],
    ['a backslash', { fileName: 'a\\b.csv' }, CSV_NAME],
    ['a leading dot', { fileName: '.hidden.csv' }, CSV_NAME],
    ['no .csv extension', { fileName: 'test3' }, CSV_NAME],
    ['spaces around the name', { fileName: ' test3.csv ' }, CSV_NAME],
    ['a leading space', { fileName: ' test3.csv' }, CSV_NAME],
    ['a tab', { fileName: 'a\tb.csv' }, CSV_NAME],
    ['an encoded slash', { fileName: 'a%2Fb.csv' }, CSV_NAME]
  ]
  for (const [name, query, message] of rejected) {
    it(`rejects fileName ${name}`, () => {
      expect(() => parseFilesQuery(query)).to.throw(ValidationError, message)
    })
  }
})

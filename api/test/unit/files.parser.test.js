import { expect } from 'chai'
import { parseFileLines } from '../../src/files/files.parser.js'
import { readFileFixture } from '../helpers/fixtures.js'

const HEX = '70ad29aacf0b690b0467fe2b2767f765'
const HEADER = 'file,text,number,hex'

// Builds a file from its rows, with the header the external API always sends
const csv = (...rows) => [HEADER, ...rows].join('\n')

describe('parseFileLines', () => {
  it('turns a valid line into text, number and hex', () => {
    expect(parseFileLines(csv(`file1.csv,RgTya,64075909,${HEX}`)))
      .to.deep.equal([{ text: 'RgTya', number: 64075909, hex: HEX }])
  })

  it('skips the header line', () => {
    expect(parseFileLines(HEADER)).to.deep.equal([])
  })

  it('also reads a file without header', () => {
    expect(parseFileLines(`file1.csv,RgTya,6,${HEX}`)).to.have.lengthOf(1)
  })

  it('returns no lines for an empty file', () => {
    expect(parseFileLines('')).to.deep.equal([])
  })

  describe('discards a line', () => {
    const rejected = {
      'with 2 columns': 'test3.csv,PVPvg',
      'with 6 columns': `test6.csv,AcbwT,357640612,${HEX},,`,
      'with an empty file': `,RgTya,6,${HEX}`,
      'with an empty text': `test18.csv,,9384786,${HEX}`,
      'with an empty number': `test3.csv,IGvYf,,${HEX}`,
      'with an empty hex': 'test15.csv,fGICJ,5,',
      'with a number that ends in a letter (18966o)': `test6.csv,I,18966o,${HEX}`,
      'with a number in scientific notation (1e5)': `file1.csv,a,1e5,${HEX}`,
      'with an integer beyond the safe range': `file1.csv,a,9007199254740993,${HEX}`,
      // Number() would round it to 9007199254740992 without saying so
      'with a decimal whose integer part is beyond the safe range': `file1.csv,a,9007199254740993.0,${HEX}`,
      // Number() gives Infinity, which JSON.stringify writes as null
      'with a decimal too large for a number': `file1.csv,a,${'9'.repeat(310)}.5,${HEX}`,
      'with a negative decimal too large for a number': `file1.csv,a,-${'9'.repeat(310)}.5,${HEX}`,
      'with a 30-character hex': 'test18.csv,F,5,1ad130fd154a80a0106acf838f7911',
      'with a non-hex character in the hex': 'test18.csv,F,5,jz1ad130fd154a80a0106acf838f7911',
      'with an unclosed quote': `file1.csv,"unterminated,3,${HEX}`
    }

    Object.entries(rejected).forEach(([description, line]) => {
      it(description, () => {
        expect(parseFileLines(csv(line))).to.deep.equal([])
      })
    })
  })

  describe('accepts a number', () => {
    const accepted = {
      negative: ['-12', -12],
      decimal: ['3.75', 3.75],
      'with leading zeros': ['07857017', 7857017],
      'equal to the largest safe integer': ['9007199254740991', 9007199254740991],
      'decimal with a large integer part': ['123456789012.5', 123456789012.5]
    }

    Object.entries(accepted).forEach(([description, [raw, expected]]) => {
      it(description, () => {
        const [line] = parseFileLines(csv(`file1.csv,a,${raw},${HEX}`))
        expect(line.number).to.equal(expected)
      })
    })
  })

  it('accepts an uppercase hex and keeps it as received', () => {
    const [line] = parseFileLines(csv(`file1.csv,a,1,${HEX.toUpperCase()}`))
    expect(line.hex).to.equal(HEX.toUpperCase())
  })

  it('keeps a quoted comma inside the text', () => {
    const [line] = parseFileLines(csv(`file1.csv,"Buenos Aires, Argentina",5,${HEX}`))
    expect(line.text).to.equal('Buenos Aires, Argentina')
  })

  it('discards only the line with an unclosed quote, not the ones after it', () => {
    const lines = parseFileLines(csv(
      `file1.csv,first,1,${HEX}`,
      `file1.csv,"unterminated,2,${HEX}`,
      `file1.csv,third,3,${HEX}`
    ))
    expect(lines.map(line => line.text)).to.deep.equal(['first', 'third'])
  })

  it('keeps the valid lines around an invalid one', () => {
    const lines = parseFileLines(csv(
      `file1.csv,first,1,${HEX}`,
      'file1.csv,broken',
      `file1.csv,third,3,${HEX}`
    ))
    expect(lines.map(line => line.text)).to.deep.equal(['first', 'third'])
  })

  it('reads Windows line endings (CRLF)', () => {
    const text = [HEADER, `file1.csv,first,1,${HEX}`, `file1.csv,second,2,${HEX}`].join('\r\n')
    expect(parseFileLines(text).map(line => line.text)).to.deep.equal(['first', 'second'])
  })

  it('reads classic Mac line endings (CR) without dropping lines', () => {
    const text = [HEADER, `file1.csv,first,1,${HEX}`, `file1.csv,second,2,${HEX}`].join('\r')
    expect(parseFileLines(text).map(line => line.text)).to.deep.equal(['first', 'second'])
  })

  it('ignores blank lines, trailing ones included', () => {
    const text = `${HEADER}\n\nfile1.csv,first,1,${HEX}\n\n\n`
    expect(parseFileLines(text)).to.have.lengthOf(1)
  })

  describe('with the real files of the external API', () => {
    const expectedCounts = {
      'test1.csv': 0,
      'test2.csv': 1,
      'test3.csv': 2,
      'test6.csv': 0,
      'test9.csv': 10,
      'test15.csv': 0,
      'test18.csv': 0
    }

    Object.entries(expectedCounts).forEach(([fileName, count]) => {
      it(`keeps ${count} valid lines in ${fileName}`, () => {
        expect(parseFileLines(readFileFixture(fileName))).to.have.lengthOf(count)
      })
    })

    it('keeps the exact content of the valid lines in test3.csv', () => {
      expect(parseFileLines(readFileFixture('test3.csv'))).to.deep.equal([
        { text: 'mpEIsE', number: 8, hex: '826004f40e740902b3470a3c5a9a86ad' },
        { text: 'aVcLjjeyyZIpXFy', number: 762670327, hex: 'e7cbfd43edaed2392ec4aa370ecb4598' }
      ])
    })
  })
})

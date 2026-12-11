import { render, screen, within } from '@testing-library/react'
import FilesTable from './FilesTable'

const HEX = '70ad29aacf0b690b0467fe2b2767f765'

describe('FilesTable', () => {
  it('shows the four columns and one row per line', () => {
    const rows = [
      { id: 'test2.csv-0', file: 'test2.csv', text: 'RgTya', number: 64075909, hex: HEX },
      { id: 'test3.csv-0', file: 'test3.csv', text: 'abc', number: -1.5, hex: HEX }
    ]

    render(<FilesTable rows={rows} />)

    const headers = screen.getAllByRole('columnheader').map(cell => cell.textContent)
    expect(headers).toEqual(['File Name', 'Text', 'Number', 'Hex'])
    const [, first, second] = screen.getAllByRole('row')
    expect(within(first).getAllByRole('cell').map(cell => cell.textContent))
      .toEqual(['test2.csv', 'RgTya', '64075909', HEX])
    expect(within(second).getAllByRole('cell').map(cell => cell.textContent))
      .toEqual(['test3.csv', 'abc', '-1.5', HEX])
  })
})

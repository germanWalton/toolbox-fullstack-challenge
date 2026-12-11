import { screen, within } from '@testing-library/react'
import { getFilesData } from './filesApi'
import FilesPage from './FilesPage'
import { renderWithStore } from '../../test/renderWithStore'

// The page is tested against each API result; filesApi has its own HTTP tests
jest.mock('./filesApi')

const HEX = '70ad29aacf0b690b0467fe2b2767f765'

describe('FilesPage', () => {
  it('shows a spinner and then one table row per line', async () => {
    getFilesData.mockResolvedValue([
      { file: 'test2.csv', lines: [{ text: 'RgTya', number: 64075909, hex: HEX }] },
      { file: 'test3.csv', lines: [{ text: 'a', number: 1, hex: HEX }, { text: 'b', number: 2, hex: HEX }] }
    ])

    renderWithStore(<FilesPage />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading files')
    const table = await screen.findByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(4)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(getFilesData).toHaveBeenCalledTimes(1)
  })

  it('shows the error detail when the request fails', async () => {
    getFilesData.mockRejectedValue(new Error('Every file download failed'))

    renderWithStore(<FilesPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Every file download failed')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('says there is no data when the API has no valid lines', async () => {
    getFilesData.mockResolvedValue([])

    renderWithStore(<FilesPage />)

    expect(await screen.findByText('No data')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('cancels the request when the page unmounts', () => {
    let signal
    getFilesData.mockImplementation((options) => {
      signal = options.signal
      return new Promise(() => {})
    })

    const { unmount } = renderWithStore(<FilesPage />)
    unmount()

    expect(signal.aborted).toBe(true)
  })
})

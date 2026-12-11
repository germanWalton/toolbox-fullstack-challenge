import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { getFileNames, getFilesData } from './filesApi'
import FilesPage from './FilesPage'
import { renderWithStore } from '../../test/renderWithStore'

// The page is tested against each API result; filesApi has its own HTTP tests
jest.mock('./filesApi')

const HEX = '70ad29aacf0b690b0467fe2b2767f765'
const fileWith = (file, text) => ({ file, lines: [{ text, number: 1, hex: HEX }] })

// A promise the test resolves by hand, to decide which answer arrives first
function deferred () {
  const result = {}
  result.promise = new Promise(resolve => { result.resolve = resolve })
  return result
}

beforeEach(() => {
  getFileNames.mockResolvedValue(['test2.csv', 'test3.csv'])
})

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

  it('requests the chosen file and shows only its lines', async () => {
    const user = userEvent.setup()
    getFilesData.mockImplementation(async ({ fileName }) =>
      fileName ? [fileWith(fileName, 'only')] : [fileWith('test2.csv', 'a'), fileWith('test3.csv', 'b')])
    renderWithStore(<FilesPage />)
    await screen.findByRole('option', { name: 'test3.csv' })

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by file' }), 'test3.csv')

    expect(await screen.findByRole('cell', { name: 'only' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(getFilesData).toHaveBeenLastCalledWith(expect.objectContaining({ fileName: 'test3.csv' }))
  })

  it('shows the last chosen file even when an earlier choice answers later', async () => {
    const user = userEvent.setup()
    const slow = deferred()
    getFilesData.mockImplementation(({ fileName }) => {
      if (fileName === 'test2.csv') return slow.promise
      if (fileName === 'test3.csv') return Promise.resolve([fileWith('test3.csv', 'from B')])
      return Promise.resolve([])
    })
    renderWithStore(<FilesPage />)
    const select = await screen.findByRole('combobox', { name: 'Filter by file' })
    await screen.findByRole('option', { name: 'test3.csv' })

    await user.selectOptions(select, 'test2.csv')
    await user.selectOptions(select, 'test3.csv')
    expect(await screen.findByRole('cell', { name: 'from B' })).toBeInTheDocument()
    // The first request answers last, after it was cancelled
    await act(async () => slow.resolve([fileWith('test2.csv', 'from A')]))

    expect(screen.getByRole('cell', { name: 'from B' })).toBeInTheDocument()
    expect(screen.queryByRole('cell', { name: 'from A' })).not.toBeInTheDocument()
  })

  it('still loads the table when the file list fails, offering only "All files"', async () => {
    getFileNames.mockRejectedValue(new Error('The server answered with status 502'))
    getFilesData.mockResolvedValue([fileWith('test2.csv', 'a')])

    renderWithStore(<FilesPage />)

    expect(await screen.findByRole('cell', { name: 'a' })).toBeInTheDocument()
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['All files'])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps the filter visible while the table loads', async () => {
    getFilesData.mockReturnValue(new Promise(() => {}))

    renderWithStore(<FilesPage />)

    expect(screen.getByRole('combobox', { name: 'Filter by file' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toBeInTheDocument()
    // The names arrive while the table is still loading
    expect(await screen.findByRole('option', { name: 'test3.csv' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

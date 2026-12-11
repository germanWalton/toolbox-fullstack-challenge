import { screen } from '@testing-library/react'
import { getFilesData } from './features/files/filesApi'
import App from './App'
import { renderWithStore } from './test/renderWithStore'

jest.mock('./features/files/filesApi')

test('renders the header and the files page', async () => {
  getFilesData.mockResolvedValue([])

  renderWithStore(<App />)

  expect(screen.getByRole('heading', { name: 'React Test App' })).toBeInTheDocument()
  expect(await screen.findByText('No data')).toBeInTheDocument()
})

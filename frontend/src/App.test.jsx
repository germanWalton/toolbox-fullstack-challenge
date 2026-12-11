import { render, screen } from '@testing-library/react'
import App from './App'

test('renders the layout with the app title', () => {
  render(<App />)

  expect(screen.getByRole('heading', { name: 'React Test App' })).toBeInTheDocument()
  expect(screen.getByRole('main')).toBeInTheDocument()
})

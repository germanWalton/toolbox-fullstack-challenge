import { render, screen } from '@testing-library/react'
import StatusMessage from './StatusMessage'

describe('StatusMessage', () => {
  it('shows a spinner while loading', () => {
    render(<StatusMessage status='loading' />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading files')
  })

  it('shows the error in an alert', () => {
    render(<StatusMessage status='failed' error='Every file download failed' />)

    expect(screen.getByRole('alert')).toHaveTextContent('Every file download failed')
  })

  it('says there is no data when the result is empty', () => {
    render(<StatusMessage status='empty' />)

    expect(screen.getByText('No data')).toBeInTheDocument()
  })
})

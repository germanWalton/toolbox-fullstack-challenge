import Alert from 'react-bootstrap/Alert'
import Spinner from 'react-bootstrap/Spinner'

// Presentational: what to show when there is no table to show
export default function StatusMessage ({ status, error }) {
  if (status === 'loading') {
    return (
      <div className='d-flex justify-content-center py-5'>
        <Spinner animation='border' role='status'>
          <span className='visually-hidden'>Loading files</span>
        </Spinner>
      </div>
    )
  }

  if (status === 'failed') {
    return <Alert variant='danger'>{error}</Alert>
  }

  return <p className='text-center text-muted py-5'>No data</p>
}

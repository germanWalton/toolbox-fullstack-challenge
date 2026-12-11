import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import FilesTable from './components/FilesTable'
import StatusMessage from './components/StatusMessage'
import { fetchFilesData, selectFilesData, selectRows, STATUS } from './filesSlice'

// Container: talks to the store and decides which presentational piece to show
export default function FilesPage () {
  const dispatch = useDispatch()
  const { status, error } = useSelector(selectFilesData)
  const rows = useSelector(selectRows)

  useEffect(() => {
    const request = dispatch(fetchFilesData())
    // Cancels the request if the page goes away before it answers
    return () => request.abort()
  }, [dispatch])

  if (status === STATUS.FAILED) return <StatusMessage status='failed' error={error} />
  if (status !== STATUS.SUCCEEDED) return <StatusMessage status='loading' />
  if (rows.length === 0) return <StatusMessage status='empty' />
  return <FilesTable rows={rows} />
}

import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import FileFilter from './components/FileFilter'
import FilesTable from './components/FilesTable'
import StatusMessage from './components/StatusMessage'
import {
  fetchFileNames,
  fetchFilesData,
  fileSelected,
  selectFileNames,
  selectFilesData,
  selectRows,
  selectSelectedFileName,
  STATUS
} from './filesSlice'

// Container: talks to the store and decides which presentational piece to show
export default function FilesPage () {
  const dispatch = useDispatch()
  const names = useSelector(selectFileNames)
  const selectedFileName = useSelector(selectSelectedFileName)
  const { status, error } = useSelector(selectFilesData)
  const rows = useSelector(selectRows)

  useEffect(() => {
    const request = dispatch(fetchFileNames())
    return () => request.abort()
  }, [dispatch])

  useEffect(() => {
    const request = dispatch(fetchFilesData(selectedFileName))
    // A newer choice cancels the request of the previous one, so a slow answer
    // never replaces the table of the file chosen last
    return () => request.abort()
  }, [dispatch, selectedFileName])

  return (
    <>
      <FileFilter
        names={names}
        value={selectedFileName}
        onChange={fileName => dispatch(fileSelected(fileName))}
      />
      <FilesContent status={status} error={error} rows={rows} />
    </>
  )
}

function FilesContent ({ status, error, rows }) {
  if (status === STATUS.FAILED) return <StatusMessage status='failed' error={error} />
  if (status !== STATUS.SUCCEEDED) return <StatusMessage status='loading' />
  if (rows.length === 0) return <StatusMessage status='empty' />
  return <FilesTable rows={rows} />
}

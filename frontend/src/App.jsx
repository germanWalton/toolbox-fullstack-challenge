import Container from 'react-bootstrap/Container'
import Header from './components/Header'
import FilesPage from './features/files/FilesPage'

export default function App () {
  return (
    <>
      <Header />
      <Container as='main' className='py-4'>
        <FilesPage />
      </Container>
    </>
  )
}

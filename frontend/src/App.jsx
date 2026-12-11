import Container from 'react-bootstrap/Container'
import Header from './components/Header'

export default function App () {
  return (
    <>
      <Header />
      <Container as='main' className='py-4' />
    </>
  )
}

import Table from 'react-bootstrap/Table'

// Presentational: rows in, table out
export default function FilesTable ({ rows }) {
  return (
    // responsive: a 32-character hex needs horizontal scroll on small screens
    <Table striped bordered hover responsive>
      <thead>
        <tr>
          <th>File Name</th>
          <th>Text</th>
          <th>Number</th>
          <th>Hex</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.id}>
            <td>{row.file}</td>
            <td>{row.text}</td>
            <td>{row.number}</td>
            <td>{row.hex}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

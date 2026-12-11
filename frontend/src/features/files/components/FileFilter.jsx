import Form from 'react-bootstrap/Form'

// Presentational: names in, the chosen name out. '' stands for every file.
export default function FileFilter ({ names, value, onChange }) {
  return (
    <Form.Select
      aria-label='Filter by file'
      className='mb-3'
      value={value}
      onChange={event => onChange(event.target.value)}
    >
      <option value=''>All files</option>
      {names.map(name => <option key={name} value={name}>{name}</option>)}
    </Form.Select>
  )
}

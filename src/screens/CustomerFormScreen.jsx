import { useSelector } from 'react-redux'
import { isMatch } from 'date-fns'
import api from '../api/apiServices'
import MasterEditor from '../components/MasterEditor'

function prepare(data, record) {
  return {
    creditLimit: Number(record?.creditLimit || 0),
    creditDays: Number(record?.creditDays || 0),
    outstandingAmount: Number(record?.outstandingAmount || 0),
    birthday: record?.birthday || '',
    anniversary: record?.anniversary || '',
    preferredTable: record?.preferredTable || '',
    ...data,
  }
}
function validate(data) {
  const errors = {}
  for (const key of ['birthday', 'anniversary']) {
    if (data[key] && !isMatch(data[key], 'dd-MM-yyyy'))
      errors[key] = 'Use DD-MM-YYYY.'
  }
  return errors
}
export default function CustomerFormScreen(props) {
  const type = Number(useSelector((s) => s.auth.user?.businessTypeId))
  const fields = [
    ['mobile', 'Mobile Number', 'mobile'],
    ['customerName', 'Customer Name', 'name'],
    ['city', 'City'],
    ['address', 'Address', 'text', { optional: true }],
    ['gst', 'GST No', 'text', { optional: true }],
    ['discount', 'Discount %', 'percent', { initial: 0, numeric: true }],
    [
      'customerType',
      'Customer Type',
      'select',
      {
        initial: 1,
        numeric: true,
        options: [
          [1, 'Regular'],
          [2, 'Whole Sale'],
        ],
      },
    ],
  ]
  if (type === 1 || type === 2) {
    const date = { optional: true, placeholder: 'DD-MM-YYYY', maxLength: 10 }
    fields.push(
      ['birthday', 'Birthday', 'dateText', date],
      ['anniversary', 'Anniversary', 'dateText', date]
    )
  }
  if (type === 2)
    fields.push([
      'preferredTable',
      'Preferred Table',
      'select',
      {
        optional: true,
        options: [
          [1, 'T1'],
          [2, 'T2'],
        ],
      },
    ])
  return (
    <MasterEditor
      {...props}
      fullPage
      title="Customer"
      fields={fields}
      add={api.zenxposAddCustomer}
      update={api.zenxposUpdateCustomer}
      prepare={prepare}
      validate={validate}
    />
  )
}

import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
import {
  managedUserPasswordHelp,
  validateManagedUser,
  managedUserPayload,
} from '../utils/userFormValidation'
export default function AddNewUserModal(props) {
  const fields = [
    ['name', 'Full Name'],
    ['email', 'Email', 'email'],
    [
      'password',
      'Password',
      'password',
      { optional: !!props.editData, help: managedUserPasswordHelp },
    ],
    ['roleId', 'Role', 'select', { display: 'roleName' }],
    ['mobile', 'Mobile Number', 'mobile'],
    ['maxDiscountPercentage', 'Max. Discount %', 'percent'],
  ]
  return (
    <MasterEditor
      {...props}
      title="User"
      fields={fields}
      add={api.zenxposAddUser}
      update={api.zenxposUpdateUser}
      validate={validateManagedUser}
      prepare={managedUserPayload}
    />
  )
}

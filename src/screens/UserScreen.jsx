import { managementAccess, userControls } from '../utils/managementAccess'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewUserModal from '../components/AddNewUserModal'
import PasswordResetRequestsModal from '../components/PasswordResetRequestsModal'

export default function UserScreen({ open, onAccessChange }) {
  const user = useSelector((s) => s.auth.user)
  const access = managementAccess(
    user,
    'Users',
    useSelector((s) => s.roleAccess?.features)
  )
  const admin = Number(user?.isAdmin) === 1 && access.edit
  const [requests, setRequests] = useState(false)
  function controls(data) {
    const { allowed, max, used, reached, noAdd, noEdit } = userControls(
      data,
      access
    )
    return {
      noAdd,
      noEdit,
      actions: (
        <>
          {data && (
            <span className="text-sm">
              {used}/{max} users
            </span>
          )}
          {admin && allowed && (
            <button onClick={() => setRequests(true)}>Password Requests</button>
          )}
        </>
      ),
      dialog: admin && allowed && requests && (
        <PasswordResetRequestsModal onClose={() => setRequests(false)} />
      ),
      banner: data && (
        <>
          {!allowed && (
            <p>
              {data.userManagementWarning ||
                'Only the primary admin can manage users.'}
            </p>
          )}
          {reached && (
            <p>
              User limit reached ({used}/{max}).{' '}
              <button type="button" onClick={() => open('Help & Support')}>
                Contact Help &amp; Support
              </button>
            </p>
          )}
        </>
      ),
    }
  }
  return (
    <>
      <MasterList
        title="User"
        plural="Users"
        list={api.zenxposGetUsers}
        detail={api.zenxposGetUserById}
        collection="users"
        columns={[
          ['name', 'Name'],
          ['email', 'Email'],
          ['roleName', 'Role'],
          ['maxDiscountPercentage', 'Max. Discount %'],
        ]}
        lookup={{ url: api.zenxposGetRoles, key: 'roles', label: 'roleTitle' }}
        controls={controls}
        onSaved={onAccessChange}
        Editor={AddNewUserModal}
      />
    </>
  )
}

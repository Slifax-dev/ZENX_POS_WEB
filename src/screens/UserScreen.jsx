import { useState } from 'react'
import { useSelector } from 'react-redux'
import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewUserModal from '../components/AddNewUserModal'
import PasswordResetRequestsModal from '../components/PasswordResetRequestsModal'

export default function UserScreen({ open }) {
  const admin = Number(useSelector((s) => s.auth.user?.isAdmin)) === 1
  const [requests, setRequests] = useState(false)
  function controls(data) {
    const allowed = Number(data?.canManageUsers) === 1
    const limit = data?.userLimit
    const max = limit?.max ?? 3
    const used =
      limit?.used ??
      data?.users?.filter((r) => Number(r.status) === 1).length ??
      0
    const reached =
      used >= max || (limit?.max != null && !!Number(limit.reached))
    return {
      noAdd: !allowed || reached,
      noEdit: (r) => !allowed || (r.canEdit != null && !Number(r.canEdit)),
      actions: (
        <>
          {data && (
            <span className="text-sm">
              {used}/{max} users
            </span>
          )}
          {admin && (
            <button onClick={() => setRequests(true)}>Password Requests</button>
          )}
        </>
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
        Editor={AddNewUserModal}
      />
      {admin && requests && (
        <PasswordResetRequestsModal onClose={() => setRequests(false)} />
      )}
    </>
  )
}

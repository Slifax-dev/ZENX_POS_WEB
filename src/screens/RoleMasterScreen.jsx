import { useSelector } from 'react-redux'
import { managementAccess } from '../utils/managementAccess'
import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewRoleMasterModal from '../components/AddNewRoleMasterModal'

export default function RoleMasterScreen({ onAccessChange }) {
  const user = useSelector((s) => s.auth.user)
  const access = managementAccess(
    user,
    'Roles',
    useSelector((s) => s.roleAccess?.features)
  )
  return (
    <MasterList
      title="Role"
      controls={() => ({
        noAdd: !access.add,
        noEdit: (r) => !access.edit || Number(r.canEdit ?? 1) !== 1,
      })}
      onSaved={onAccessChange}
      plural="Roles"
      list={api.zenxposGetRoles}
      detail={api.zenxposGetRoleById}
      collection="roles"
      columns={[['roleTitle', 'Role']]}
      Editor={AddNewRoleMasterModal}
    />
  )
}

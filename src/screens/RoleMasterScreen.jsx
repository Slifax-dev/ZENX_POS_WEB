import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewRoleMasterModal from '../components/AddNewRoleMasterModal'

export default function RoleMasterScreen() {
  return (
    <MasterList
      title="Role"
      plural="Roles"
      list={api.zenxposGetRoles}
      detail={api.zenxposGetRoleById}
      collection="roles"
      columns={[['roleTitle', 'Role']]}
      Editor={AddNewRoleMasterModal}
    />
  )
}

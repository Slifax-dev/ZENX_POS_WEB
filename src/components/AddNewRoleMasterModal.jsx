import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [['roleTitle', 'Role', 'letters']]
export default function AddNewRoleMasterModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Role"
      fields={fields}
      add={api.zenxposAddRole}
      update={api.zenxposUpdateRole}
    />
  )
}

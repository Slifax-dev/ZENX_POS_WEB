import api from '../api/apiServices'
import MasterEditor from './MasterEditor'
const fields = [
  ['teamCode', 'Team Code', 'code'],
  ['teamName', 'Team Name', 'name'],
]
export default function AddNewTeamModal(props) {
  return (
    <MasterEditor
      {...props}
      title="Team"
      fields={fields}
      add={api.zenxposAddTeam}
      update={api.zenxposUpdateTeam}
    />
  )
}

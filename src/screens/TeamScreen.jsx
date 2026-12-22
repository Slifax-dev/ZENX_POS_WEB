import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewTeamModal from '../components/AddNewTeamModal'

export default function TeamScreen() {
  return (
    <MasterList
      title="Team"
      plural="Teams"
      list={api.zenxposGetTeams}
      detail={api.zenxposGetTeamById}
      collection="teams"
      columns={[
        ['teamCode', 'Team Code'],
        ['teamName', 'Team Name'],
      ]}
      Editor={AddNewTeamModal}
    />
  )
}

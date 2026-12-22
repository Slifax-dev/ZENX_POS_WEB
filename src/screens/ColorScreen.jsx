import api from '../api/apiServices'
import MasterList from '../components/MasterList'
import AddNewColorModal from '../components/AddNewColorModal'

export default function ColorScreen() {
  return (
    <MasterList
      title="Colour"
      plural="Colours"
      list={api.zenxposGetColours}
      detail={api.zenxposGetColourById}
      collection="colours"
      columns={[
        ['colourCode', 'Colour Code'],
        ['colourName', 'Colour Name'],
      ]}
      Editor={AddNewColorModal}
    />
  )
}

import { View, Text, Image } from '../../native';
import { useSelector } from 'react-redux';
import resolveImageUri from '../../utils/resolveImageUri';

const ReceiptHeader = ({ bill, styles }) => {
  const user = useSelector(state => state.auth.user);

  const store = bill?.store || {};
  const logo = resolveImageUri(store.logo || user?.logo);
  const hasContact = Boolean(store.contact);
  const hasGstNo = Boolean(store.gstNo);

  return (
    <>
      <View style={styles.header}>
        {bill?.showLogo && logo ? (
          <Image
            source={{ uri: logo }}
            style={styles.logo}
            resizeMode="contain"
            onError={error => console.log('RECEIPT LOGO LOAD ERROR:', logo, error?.nativeEvent?.error)}
          />
        ) : null}

        <View style={styles.storeInfo}>
          <View style={styles.storenamemiddle}>
            {store.name ? <Text style={styles.storeName}>{store.name}</Text> : null}
          </View>
          <View style={styles.contactRow}>
            {hasContact ? (
              <Text style={styles.contactText}>Contact: {store.contact}</Text>
            ) : null}
            {hasContact && hasGstNo ? (
              <View style={styles.separatorContainer}>
                <Text style={styles.separatorText}>|</Text>
              </View>
            ) : null}

            {hasGstNo ? (
              <Text style={styles.gstText}>GST.No: {store.gstNo}</Text>
            ) : null}
          </View>
        </View>
      </View>
      <View style={styles.addressContainer}>
        {store.address1 ? (
          <Text style={styles.address}>{store.address1}</Text>
        ) : null}

        {store.address2 ? (
          <Text style={styles.address}>{store.address2}</Text>
        ) : null}
      </View>
    </>
  );
};

export default ReceiptHeader;

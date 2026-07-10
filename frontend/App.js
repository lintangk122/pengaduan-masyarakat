import { StyleSheet, SafeAreaView, Platform } from 'react-native';
import CreateComplaintScreen from './components/CreateComplaintScreen';

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <CreateComplaintScreen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    maxWidth: Platform.OS === 'web' ? 480 : '100%',
    width: '100%',
    alignSelf: 'center',
  },
});

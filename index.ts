import { registerRootComponent } from 'expo';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';

import App from './App';
import { handleBackgroundMessage } from './src/services/firebaseMessaging';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
try {
  setBackgroundMessageHandler(getMessaging(), handleBackgroundMessage);
} catch {
  // Expo Go/emulators without native Firebase support can still run the demo.
}

registerRootComponent(App);

import { initializeApp } from 'firebase/app';
import { Platform } from 'react-native';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Recipe App's own Firebase project (not secret: every Firebase app ships this).
const firebaseConfig = {
  apiKey: 'AIzaSyBks7DCMmblChksgJEUd4di4nh34I6Rfw8',
  authDomain: 'recipe-app-a57cd.firebaseapp.com',
  projectId: 'recipe-app-a57cd',
  storageBucket: 'recipe-app-a57cd.firebasestorage.app',
  messagingSenderId: '28229927109',
  appId: '1:28229927109:web:b85c6703ec3122e31370ac',
};

export const app = initializeApp(firebaseConfig);

// Same set-up as Championes: remember the sign-in on the phone.
export const auth = Platform.OS === 'web'
  ? getAuth(app)
  : initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });

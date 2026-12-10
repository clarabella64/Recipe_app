// Small key/value store for sign-in details.
// On phones it uses the phone's secure storage. On the web (where secure storage doesn't exist)
// it uses the browser's own storage for this website.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const onWeb = Platform.OS === 'web';

export async function getItem(key) {
  if (onWeb) return window.localStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

export async function setItem(key, value) {
  if (onWeb) return window.localStorage.setItem(key, value);
  return SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key) {
  if (onWeb) return window.localStorage.removeItem(key);
  return SecureStore.deleteItemAsync(key);
}

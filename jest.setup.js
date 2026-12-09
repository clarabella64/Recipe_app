// Runs before every app test (unit and functional).
// Phone storage doesn't exist in tests, so use the in-memory stand-in that AsyncStorage provides.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

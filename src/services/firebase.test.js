// Covers the Firebase set-up: the right project, and the sign-in remembered on phones (but not on web).
jest.mock('firebase/app', () => ({ initializeApp: jest.fn(() => ({ name: 'app' })) }));
jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(() => 'web-auth'),
  initializeAuth: jest.fn(() => 'phone-auth'),
  getReactNativePersistence: jest.fn(() => 'phone-storage'),
}));

// Loads firebase.js fresh, pretending to be running on the given platform.
// Returns the module plus the Firebase stand-ins it used.
function load(os) {
  let out;
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    out = { ...require('./firebase'), firebaseApp: require('firebase/app'), firebaseAuth: require('firebase/auth') };
  });
  return out;
}

test('connects to the Recipe App Firebase project', () => {
  const { initializeApp } = load('ios').firebaseApp;
  expect(initializeApp).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'recipe-app-a57cd' }));
});

test('on a phone, the sign-in is remembered in phone storage', () => {
  const { auth, firebaseAuth } = load('ios');
  const { initializeAuth, getReactNativePersistence } = firebaseAuth;
  expect(getReactNativePersistence).toHaveBeenCalled();
  expect(initializeAuth).toHaveBeenCalledWith({ name: 'app' }, { persistence: 'phone-storage' });
  expect(auth).toBe('phone-auth');
});

test('on the web, the normal browser sign-in is used', () => {
  const { auth, firebaseAuth } = load('web');
  const { getAuth, initializeAuth } = firebaseAuth;
  expect(getAuth).toHaveBeenCalledWith({ name: 'app' });
  expect(initializeAuth).not.toHaveBeenCalled();
  expect(auth).toBe('web-auth');
});

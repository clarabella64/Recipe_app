// Unit tests for the app side of the Coach (src/services/coach.js).
import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInAnonymously } from 'firebase/auth';
import { getAccessToken } from './fuelinAuth';
import { loadPrefs } from './preferences';
import { askCoach } from './coach';

// Mocks (Jest moves these above the imports).
const mockAsk = jest.fn();
const mockAuth = { currentUser: null };
jest.mock('firebase/functions', () => ({ getFunctions: jest.fn(() => 'fns'), httpsCallable: jest.fn(() => (...a) => mockAsk(...a)) }));
jest.mock('firebase/auth', () => ({ signInAnonymously: jest.fn(async () => { mockAuth.currentUser = { uid: 'anon' }; }) }));
jest.mock('./firebase', () => ({ app: 'app', get auth() { return mockAuth; } }));
jest.mock('./fuelinAuth', () => ({ getAccessToken: jest.fn() }));
jest.mock('./preferences', () => ({ loadPrefs: jest.fn() }));


const chat = [{ role: 'user', text: 'How am I doing?' }];

beforeEach(() => {
  mockAuth.currentUser = null;
  signInAnonymously.mockClear();
  mockAsk.mockReset().mockResolvedValue({ data: { reply: 'Going well.' } });
  getAccessToken.mockResolvedValue('fuelin-token');
  loadPrefs.mockResolvedValue({ include: ['rice'], exclude: ['fish'], cuisines: [], spice: 'mild' });
});

test('calls askCoach in europe-west2 with a 5 minute timeout', () => {
  expect(getFunctions).toHaveBeenCalledWith('app', 'europe-west2');
  expect(httpsCallable).toHaveBeenCalledWith('fns', 'askCoach', { timeout: 300000 });
});

test('signs in anonymously when nobody is signed in', async () => {
  await askCoach(chat);
  expect(signInAnonymously).toHaveBeenCalledTimes(1);
});

test('skips anonymous sign-in when already signed in', async () => {
  mockAuth.currentUser = { uid: 'x' };
  await askCoach(chat);
  expect(signInAnonymously).not.toHaveBeenCalled();
});

test('asks the user to sign in to Fuelin when there is no Fuelin token', async () => {
  getAccessToken.mockResolvedValue(null);
  await expect(askCoach(chat)).rejects.toThrow('Sign in to Fuelin first (This week tab).');
  expect(mockAsk).not.toHaveBeenCalled();
});

test('sends the Fuelin token, the chat and the food lists, and returns the reply', async () => {
  expect(await askCoach(chat)).toBe('Going well.');
  expect(mockAsk).toHaveBeenCalledWith({ fuelinToken: 'fuelin-token', chat, include: ['rice'], exclude: ['fish'] });
});

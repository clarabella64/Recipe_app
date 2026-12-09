import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInAnonymously } from 'firebase/auth';
import { app, auth } from './firebase';
import { getAccessToken } from './fuelinAuth';
import { loadPrefs } from './preferences';

// The coach runs in London (europe-west2) and can take a minute to read Fuelin.
const ask = httpsCallable(getFunctions(app, 'europe-west2'), 'askCoach', { timeout: 300000 });

// chat = [{ role: 'user' | 'assistant', text }], oldest first, last one from the user.
export async function askCoach(chat) {
  if (!auth.currentUser) await signInAnonymously(auth);
  const fuelinToken = await getAccessToken();
  if (!fuelinToken) throw new Error('Sign in to Fuelin first (This week tab).');
  const prefs = await loadPrefs();
  const { data } = await ask({ fuelinToken, chat, include: prefs.include, exclude: prefs.exclude });
  return data.reply;
}

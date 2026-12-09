// One place for the app's colours, spacing and text sizes.
// Change a colour here and it changes everywhere.
export const colors = {
  bg: '#F7F5F0', // warm off-white page background
  card: '#FFFFFF',
  text: '#1F2A24',
  muted: '#6B7280',
  border: '#E7E3DA',
  primary: '#2E7D5B', // herb green
  primaryDark: '#1F5E43',
  primarySoft: '#E3F1EA',
  danger: '#C0392B',
  dangerSoft: '#FBEAEA',
};

// Each macro has a strong colour (bars), a soft colour (pill background) and a dark colour (pill text).
export const macro = {
  kcal: { bar: '#6B7280', bg: '#EFEDE6', fg: '#3F463F' },
  protein: { bar: '#E0565B', bg: '#FCE8E8', fg: '#A8323A' },
  carbs: { bar: '#E9A23B', bg: '#FDF1DC', fg: '#8A5A0F' },
  fat: { bar: '#4A8FD6', bg: '#E3EEFA', fg: '#245C9A' },
};

// Gaps and padding, from extra small to extra large.
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

// How rounded corners are. pill gives fully rounded ends.
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

// Text styles shared by every screen.
export const type = {
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  body: { fontSize: 16, color: colors.text },
  small: { fontSize: 13, color: colors.muted },
};

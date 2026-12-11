// Coach tab: a chat with the nutrition coach (the askCoach Cloud Function), which reads Fuelin to answer.
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { askCoach } from '../services/coach';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, Card } from '../components/ui';
import { sayTime, startStopwatch } from '../utils/stopwatch';

// Example questions on the welcome card. Tapping one sends it.
const STARTERS = [
  'How am I doing on my macros this week?',
  'Plan my meals for tomorrow',
  'What should I eat before my next long session?',
];

// The Coach screen: the chat so far, a thinking bubble while waiting, and a box to type a question.
export default function CoachScreen() {
  const [chat, setChat] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef(null);

  // Errors are shown on screen but never sent to the coach. Only the role and text of each message are sent.
  const forCoach = (list) => list.filter((m) => m.role !== 'error').map(({ role, text }) => ({ role, text }));

  // Sends a question (a tapped starter, or what's typed) with the chat so far, then adds the coach's reply.
  async function send(question) {
    const q = (question || text).trim();
    if (!q || busy) return;
    const before = forCoach(chat);
    const next = [...before, { role: 'user', text: q }];
    setChat(next);
    setText('');
    setBusy(true);
    const seconds = startStopwatch(); // how long the coach took, shown under the reply
    try {
      const reply = await askCoach(next);
      setChat([...next, { role: 'assistant', text: reply, seconds: seconds() }]);
    } catch (e) {
      // Take the question back off and put it back in the box, so it can be asked again.
      setChat([...before, { role: 'error', text: 'Error: ' + e.message }]);
      setText(q);
    } finally {
      setBusy(false);
    }
  }

  const canSend = !busy && !!text.trim();

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroller.current && scroller.current.scrollToEnd({ animated: true })}
      >
        {chat.length === 0 && (
          <Card style={styles.center}>
            <Text style={styles.bigEmoji}>💬</Text>
            <Text style={styles.cardTitle}>Your nutrition coach</Text>
            <Text style={[styles.centerText, { marginBottom: spacing.lg }]}>
              Ask anything about your Fuelin plan. Try one of these:
            </Text>
            {STARTERS.map((s) => (
              <Pressable key={s} style={styles.starter} onPress={() => send(s)}>
                <Text style={styles.starterText}>{s}</Text>
              </Pressable>
            ))}
          </Card>
        )}

        {chat.map((m, n) => (
          <View key={n} style={[styles.bubble, m.role === 'user' ? styles.me : m.role === 'error' ? styles.error : styles.coach]}>
            <Text style={[styles.bubbleText, m.role === 'user' && styles.meText, m.role === 'error' && styles.errorText]}>{m.text}</Text>
            {m.seconds != null && <Text style={styles.took}>Answered in {sayTime(m.seconds)}</Text>}
          </View>
        ))}

        {busy && (
          <View style={[styles.bubble, styles.coach, styles.thinking]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={type.small}>Reading your plan. This can take a minute…</Text>
          </View>
        )}

        {chat.length > 0 && !busy && (
          <AppButton small variant="outline" title="Start a new chat" onPress={() => setChat([])} style={styles.newChat} />
        )}
      </ScrollView>

      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Ask about your plan…"
          placeholderTextColor={colors.muted}
          multiline
        />
        <Pressable
          onPress={() => send()}
          disabled={!canSend}
          style={[styles.send, !canSend && { opacity: 0.4 }]}
          accessibilityRole="button"
          accessibilityLabel="Send"
        >
          <Text style={styles.sendText}>↑</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  center: { alignItems: 'center', paddingVertical: spacing.xl },
  bigEmoji: { fontSize: 40, marginBottom: spacing.sm },
  cardTitle: { ...type.heading, marginBottom: spacing.xs },
  centerText: { ...type.small, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  starter: {
    alignSelf: 'stretch',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  starterText: { color: colors.primaryDark, fontSize: 15, fontWeight: '600' },
  bubble: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: 18, maxWidth: '88%' },
  bubbleText: { ...type.body, fontSize: 15, lineHeight: 22 },
  me: { backgroundColor: colors.primary, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  meText: { color: '#FFFFFF' },
  coach: {
    backgroundColor: colors.card,
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
    boxShadow: '0px 2px 10px rgba(31, 42, 36, 0.07)',
  },
  error: { backgroundColor: colors.dangerSoft, alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  errorText: { color: colors.danger },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  newChat: { alignSelf: 'center', marginTop: spacing.sm },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    paddingHorizontal: spacing.lg,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 16,
    color: colors.text,
  },
  send: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  sendText: { color: '#FFFFFF', fontSize: 22, fontWeight: '700' },
  took: { ...type.small, fontSize: 12, marginTop: spacing.xs },
});

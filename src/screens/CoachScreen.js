import React, { useRef, useState } from 'react';
import {
  Button, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View, StyleSheet,
} from 'react-native';
import { askCoach } from '../services/coach';

const STARTERS = [
  'How am I doing on my macros this week?',
  'Plan my meals for tomorrow',
  'What should I eat before my next long session?',
];

export default function CoachScreen() {
  const [chat, setChat] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef(null);

  // Errors are shown on screen but never sent to the coach.
  const forCoach = (list) => list.filter((m) => m.role !== 'error');

  async function send(question) {
    const q = (question || text).trim();
    if (!q || busy) return;
    const before = forCoach(chat);
    const next = [...before, { role: 'user', text: q }];
    setChat(next);
    setText('');
    setBusy(true);
    try {
      const reply = await askCoach(next);
      setChat([...next, { role: 'assistant', text: reply }]);
    } catch (e) {
      // Take the question back off and put it back in the box, so it can be asked again.
      setChat([...before, { role: 'error', text: 'Error: ' + e.message }]);
      setText(q);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        style={styles.page}
        ref={scroller}
        onContentSizeChange={() => scroller.current && scroller.current.scrollToEnd({ animated: true })}
      >
        {chat.length === 0 && (
          <View>
            <Text style={styles.intro}>Ask your coach about your Fuelin plan. Try:</Text>
            {STARTERS.map((s) => (
              <Text key={s} style={styles.starter} onPress={() => send(s)}>{s}</Text>
            ))}
          </View>
        )}
        {chat.map((m, n) => (
          <View key={n} style={[styles.bubble, m.role === 'user' ? styles.me : m.role === 'error' ? styles.error : styles.coach]}>
            <Text>{m.text}</Text>
          </View>
        ))}
        {busy && <Text style={styles.status}>Coach is reading your plan. This can take a minute…</Text>}
        <View style={{ height: 20 }} />
      </ScrollView>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Ask about your plan…"
          multiline
        />
        <Button title="Send" onPress={() => send()} disabled={busy || !text.trim()} />
      </View>
      {chat.length > 0 && !busy && <Button title="New chat" onPress={() => setChat([])} />}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16 },
  intro: { fontSize: 16, marginBottom: 12 },
  starter: { color: '#2e7d32', fontSize: 16, paddingVertical: 8 },
  bubble: { padding: 12, borderRadius: 12, marginBottom: 10, maxWidth: '90%' },
  me: { backgroundColor: '#e8f5e9', alignSelf: 'flex-end' },
  coach: { backgroundColor: '#f2f2f2', alignSelf: 'flex-start' },
  error: { backgroundColor: '#fdecea', alignSelf: 'flex-start' },
  status: { color: '#666', fontStyle: 'italic', marginTop: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'center', padding: 8, borderTopWidth: 1, borderColor: '#ddd' },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 8, marginRight: 8, maxHeight: 120 },
});

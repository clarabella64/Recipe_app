import React, { useState } from 'react';
import { Button, View, ScrollView, Text, StyleSheet } from 'react-native';
import { signIn, signOut } from './src/services/fuelinAuth';
import { listTools } from './src/services/fuelin';

export default function App() {
  const [tools, setTools] = useState([]);
  const [status, setStatus] = useState('Not signed in');

  async function run(label, fn) {
    try { setStatus(label + '…'); await fn(); }
    catch (e) { setStatus('Error: ' + e.message); }
  }

  return (
    <View style={styles.page}>
      <Text style={styles.title}>Recipe App</Text>
      <Button title="Sign in to Fuelin" onPress={() => run('Signing in', async () => { await signIn(); setStatus('Signed in'); })} />
      <Button title="Show Fuelin tools" onPress={() => run('Loading', async () => { setTools(await listTools()); setStatus('Loaded'); })} />
      <Button title="Sign out" onPress={() => run('Signing out', async () => { await signOut(); setTools([]); setStatus('Signed out'); })} />
      <Text style={styles.status}>{status}</Text>
      <ScrollView>
        {tools.map((t) => (
          <Text key={t.name} style={styles.tool}>
            <Text style={{ fontWeight: 'bold' }}>{t.name}</Text>{'\n'}{t.description}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, paddingTop: 60, gap: 8 },
  title: { fontSize: 24, fontWeight: 'bold' },
  status: { color: '#666', marginVertical: 8 },
  tool: { marginBottom: 12 },
});

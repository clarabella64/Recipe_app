# Step: peek at this week's Fuelin data

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: before building the macros screen, Claire wants to see exactly what Fuelin's `get_week_summary` and `get_dietary_profile` tools send back. Only these read-only tools are called. Never call log_food, skip_meal, log_weight, log_wellbeing, refresh_plan, undo_last_log or update_settings.

## 1. Replace everything in `App.js` with exactly this code

```js
import React, { useState } from 'react';
import { Button, View, ScrollView, Text, StyleSheet } from 'react-native';
import { signIn, signOut } from './src/services/fuelinAuth';
import { listTools, callTool } from './src/services/fuelin';

export default function App() {
  const [output, setOutput] = useState('');
  const [status, setStatus] = useState('');

  async function run(label, fn) {
    try { setStatus(label + '…'); await fn(); setStatus('Done'); }
    catch (e) { setStatus('Error: ' + e.message); }
  }

  async function peek(toolName) {
    const tools = await listTools();
    const tool = tools.find((t) => t.name === toolName);
    const r = await callTool(toolName, {});
    setOutput(
      `TOOL: ${toolName}\n\nINPUTS IT ACCEPTS:\n${JSON.stringify(tool && tool.inputSchema, null, 2)}\n\n` +
      `TEXT ANSWER:\n${r.text}\n\nDATA ANSWER:\n${JSON.stringify(r.structured, null, 2)}`
    );
  }

  return (
    <View style={styles.page}>
      <Text style={styles.title}>Recipe App</Text>
      <Button title="Sign in to Fuelin" onPress={() => run('Signing in', signIn)} />
      <Button title="This week (raw)" onPress={() => run('Loading week', () => peek('get_week_summary'))} />
      <Button title="My food profile (raw)" onPress={() => run('Loading profile', () => peek('get_dietary_profile'))} />
      <Button title="Sign out" onPress={() => run('Signing out', async () => { await signOut(); setOutput(''); })} />
      <Text style={styles.status}>{status}</Text>
      <ScrollView>
        <Text selectable style={styles.output}>{output}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, paddingTop: 60, gap: 8 },
  title: { fontSize: 24, fontWeight: 'bold' },
  status: { color: '#666', marginVertical: 8 },
  output: { fontFamily: 'monospace', fontSize: 12 },
});
```

## 2. Finish

Tell Claire it's done. Don't commit; this is a temporary test screen.

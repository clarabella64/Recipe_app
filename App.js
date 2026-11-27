import React, { useEffect, useState } from 'react';
import { Button, View, ScrollView, Text, StyleSheet } from 'react-native';
import { signIn, signOut, getAccessToken } from './src/services/fuelinAuth';
import { getWeeklyMacros } from './src/services/macros';
import { kcal } from './src/utils/macros';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Bar({ label, value, goal }) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.barTrack}><View style={[styles.barFill, { flex: pct }]} /><View style={{ flex: 1 - pct }} /></View>
      <Text style={styles.barNum}>{value} / {goal} g</Text>
    </View>
  );
}

export default function App() {
  const [week, setWeek] = useState(null);
  const [status, setStatus] = useState('');
  const [signedIn, setSignedIn] = useState(false);

  async function load() {
    try {
      setStatus('Loading this week…');
      setWeek(await getWeeklyMacros());
      setStatus('');
    } catch (e) {
      setStatus('Error: ' + e.message);
    }
  }

  useEffect(() => {
    getAccessToken().then((t) => { setSignedIn(!!t); if (t) load(); }).catch(() => {});
  }, []);

  return (
    <View style={styles.page}>
      <Text style={styles.title}>This week</Text>
      {!signedIn ? (
        <Button title="Sign in to Fuelin" onPress={async () => {
          try { await signIn(); setSignedIn(true); load(); } catch (e) { setStatus('Error: ' + e.message); }
        }} />
      ) : (
        <Button title="Refresh" onPress={load} />
      )}
      {!!status && <Text style={styles.status}>{status}</Text>}

      {week && (
        <ScrollView>
          <Text style={styles.heading}>Week so far (eaten / goal)</Text>
          <Bar label="Protein" value={week.eaten.protein} goal={week.goal.protein} />
          <Bar label="Carbs" value={week.eaten.carb} goal={week.goal.carb} />
          <Bar label="Fat" value={week.eaten.fat} goal={week.goal.fat} />

          <Text style={styles.heading}>Still to eat, today to Sunday ({week.daysAhead} days)</Text>
          <Text style={styles.big}>
            Protein {week.stillToEat.protein} g · Carbs {week.stillToEat.carb} g · Fat {week.stillToEat.fat} g
          </Text>
          <Text style={styles.small}>About {kcal(week.stillToEat)} kcal</Text>

          <Text style={styles.heading}>Day by day</Text>
          {week.days.map((d) => (
            <Text key={d.date} style={styles.day}>
              <Text style={{ fontWeight: 'bold' }}>{DAY[new Date(d.date + 'T12:00:00').getDay()]} {d.date.slice(8)}</Text>
              {`  P ${d.protein}/${d.proteinGoal}  C ${d.carb}/${d.carbGoal}  F ${d.fat}/${d.fatGoal}`}
              {'\n'}<Text style={styles.small}>{d.carbLevel}</Text>
            </Text>
          ))}

          <View style={{ height: 24 }} />
          <Button title="Sign out" onPress={async () => { await signOut(); setSignedIn(false); setWeek(null); }} />
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 16, paddingTop: 60, gap: 8, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: 'bold' },
  status: { color: '#666', marginVertical: 8 },
  heading: { fontSize: 18, fontWeight: 'bold', marginTop: 20, marginBottom: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  barLabel: { width: 64 },
  barTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: '#eee', flexDirection: 'row', overflow: 'hidden' },
  barFill: { backgroundColor: '#2e7d32' },
  barNum: { width: 100, textAlign: 'right', fontSize: 12 },
  big: { fontSize: 16 },
  small: { fontSize: 12, color: '#666' },
  day: { marginBottom: 8 },
});

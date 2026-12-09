import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { signIn, signOut, getAccessToken } from '../services/fuelinAuth';
import { getWeeklyMacros } from '../services/macros';
import { dayLabel, kcal, todayISO } from '../utils/macros';
import { colors, macro, radius, spacing, type } from '../theme';
import { AppButton, Card, MacroPills, Tag } from '../components/ui';

// A coloured progress bar with its label and numbers, e.g. "Protein   73 / 455 g".
function Bar({ label, value, goal, colour }) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <View style={styles.barBlock}>
      <View style={styles.barTop}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={type.small}>{value} / {goal} g</Text>
      </View>
      <View style={styles.barTrack}>
        <View style={{ flex: pct, backgroundColor: colour }} />
        <View style={{ flex: 1 - pct }} />
      </View>
    </View>
  );
}

// One small bar for the day cards: "P 26/155".
function MiniBar({ letter, value, goal, colour }) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.miniText}>{letter} {value}/{goal}</Text>
      <View style={styles.miniTrack}>
        <View style={{ flex: pct, backgroundColor: colour }} />
        <View style={{ flex: 1 - pct }} />
      </View>
    </View>
  );
}

export default function WeekScreen() {
  const [week, setWeek] = useState(null);
  const [status, setStatus] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setBusy(true);
      setStatus('');
      setWeek(await getWeeklyMacros());
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    getAccessToken().then((t) => { setSignedIn(!!t); if (t) load(); }).catch(() => {});
  }, []);

  const today = todayISO();

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      {!signedIn && (
        <Card style={styles.center}>
          <Text style={styles.bigEmoji}>📊</Text>
          <Text style={styles.cardTitle}>Connect your Fuelin account</Text>
          <Text style={[styles.centerText, { marginBottom: spacing.lg }]}>
            Sign in to see your macros for the week and get recipes that fit them.
          </Text>
          <AppButton title="Sign in to Fuelin" onPress={async () => {
            try { await signIn(); setSignedIn(true); load(); } catch (e) { setStatus('Error: ' + e.message); }
          }} />
        </Card>
      )}

      {signedIn && !week && busy && <Text style={styles.status}>Loading this week…</Text>}
      {!!status && <Text style={styles.error}>{status}</Text>}

      {week && (
        <>
          <Card>
            <Text style={type.small}>Still to eat, today to Sunday ({week.daysAhead} {week.daysAhead === 1 ? 'day' : 'days'})</Text>
            <Text style={styles.hero}>{kcal(week.stillToEat).toLocaleString()} kcal</Text>
            <MacroPills protein={week.stillToEat.protein} carbs={week.stillToEat.carb} fat={week.stillToEat.fat} />
          </Card>

          <Card>
            <Text style={styles.cardTitle}>Week so far</Text>
            <Bar label="Protein" value={week.eaten.protein} goal={week.goal.protein} colour={macro.protein.bar} />
            <Bar label="Carbs" value={week.eaten.carb} goal={week.goal.carb} colour={macro.carbs.bar} />
            <Bar label="Fat" value={week.eaten.fat} goal={week.goal.fat} colour={macro.fat.bar} />
          </Card>

          <Text style={styles.sectionTitle}>Day by day</Text>
          {week.days.map((d) => (
            <Card key={d.date} style={d.date === today && styles.todayCard}>
              <View style={styles.dayTop}>
                <Text style={styles.dayName}>{dayLabel(d.date)}</Text>
                {d.date === today && <Tag label="Today" />}
              </View>
              {!!d.carbLevel && (
                <Text style={styles.carbLevel}>{d.carbLevel.charAt(0).toUpperCase() + d.carbLevel.slice(1)}</Text>
              )}
              <View style={styles.miniRow}>
                <MiniBar letter="P" value={d.protein} goal={d.proteinGoal} colour={macro.protein.bar} />
                <MiniBar letter="C" value={d.carb} goal={d.carbGoal} colour={macro.carbs.bar} />
                <MiniBar letter="F" value={d.fat} goal={d.fatGoal} colour={macro.fat.bar} />
              </View>
            </Card>
          ))}

          <View style={styles.buttons}>
            <AppButton variant="secondary" title={busy ? 'Refreshing…' : '↻  Refresh'} busy={busy} onPress={load} />
            <AppButton variant="outline" title="Sign out of Fuelin" onPress={async () => {
              await signOut(); setSignedIn(false); setWeek(null);
            }} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  center: { alignItems: 'center', paddingVertical: spacing.xl },
  bigEmoji: { fontSize: 40, marginBottom: spacing.sm },
  centerText: { ...type.small, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  status: { ...type.small, textAlign: 'center' },
  error: { color: colors.danger, textAlign: 'center' },
  hero: { fontSize: 32, fontWeight: '700', color: colors.text, marginTop: spacing.xs, marginBottom: spacing.md },
  cardTitle: { ...type.heading, marginBottom: spacing.md },
  sectionTitle: { ...type.heading, marginTop: spacing.sm },
  barBlock: { marginBottom: spacing.md },
  barTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  barLabel: { ...type.body, fontWeight: '600' },
  barTrack: { height: 10, borderRadius: radius.pill, backgroundColor: colors.bg, flexDirection: 'row', overflow: 'hidden' },
  todayCard: { borderWidth: 2, borderColor: colors.primary },
  dayTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  carbLevel: { ...type.small, marginTop: 2, marginBottom: spacing.md },
  dayName: { ...type.body, fontWeight: '700' },
  miniRow: { flexDirection: 'row', gap: spacing.md },
  miniText: { ...type.small, fontSize: 12, marginBottom: 4 },
  miniTrack: { height: 6, borderRadius: radius.pill, backgroundColor: colors.bg, flexDirection: 'row', overflow: 'hidden' },
  buttons: { gap: spacing.sm, marginTop: spacing.sm },
});

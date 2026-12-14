// This week tab: Fuelin sign-in, what's still to eat until Sunday, the week's totals and a card for each day.
// It shows the last week read straight away, then reads Fuelin again when the tab opens (if the last read is over
// a minute old), when the app comes back to the front, and on pull-down or Refresh.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { signIn, signOut, getAccessToken } from '../services/fuelinAuth';
import { forgetWeek, getSavedWeek, getWeeklyMacros } from '../services/macros';
import { dayCalories, dayLabel, kcal, todayISO } from '../utils/macros';
import { colors, macro, radius, spacing, type } from '../theme';
import { AppButton, Card, MacroPills, Tag } from '../components/ui';
import Trends from '../components/Trends';

// Red / amber / green colours for how close a day's calories are to target.
const STATUS = {
  green: { bg: '#E3F1EA', fg: '#1F5E43', dot: '#2E9E5B' },
  amber: { bg: '#FDF1DC', fg: '#8A5A0F', dot: '#E9A23B' },
  red: { bg: '#FBEAEA', fg: '#B42318', dot: '#D64545' },
};

// The calories line on a day card: "1,322 / 1,550 kcal" plus a coloured "15% under" label.
function DayCalories({ day, today }) {
  const c = dayCalories(day, today);
  const n = (x) => x.toLocaleString();
  if (c.when === 'future') return <Text style={styles.kcalLine}>Target {n(c.target)} kcal</Text>;
  if (c.actual === 0) return <Text style={styles.kcalLine}>Nothing logged · target {n(c.target)} kcal</Text>;
  const pct = Math.round(Math.abs(c.offBy) * 100);
  const label = pct === 0 ? 'On target' : `${pct}% ${c.offBy > 0 ? 'over' : 'under'}`;
  const s = STATUS[c.status];
  return (
    <View style={styles.kcalRow}>
      <Text style={[styles.kcalLine, { marginBottom: 0 }]}>
        <Text style={styles.kcalActual}>{n(c.actual)}</Text> / {n(c.target)} kcal{c.when === 'today' ? ' so far' : ''}
      </Text>
      {s && (
        <View style={[styles.badge, { backgroundColor: s.bg }]}>
          <View style={[styles.dot, { backgroundColor: s.dot }]} />
          <Text style={[styles.badgeText, { color: s.fg }]}>{label}</Text>
        </View>
      )}
    </View>
  );
}

// A coloured progress bar with its label and numbers, e.g. "Protein   73 / 455 g" (unit can be "kcal").
function Bar({ label, value, goal, colour, unit = 'g' }) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <View style={styles.barBlock}>
      <View style={styles.barTop}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={type.small}>{value.toLocaleString()} / {goal.toLocaleString()} {unit}</Text>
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

// The This week screen. Shows a sign-in card until Fuelin is connected.
export default function WeekScreen() {
  const [week, setWeek] = useState(null);
  const [status, setStatus] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [updated, setUpdated] = useState(null); // when Fuelin was last read
  const loading = useRef(false); // stops two reads running at once

  // Show the last week read straight away, while Fuelin is asked again.
  useEffect(() => {
    getSavedWeek().then((saved) => {
      if (!saved) return;
      setWeek((now) => now || saved);
      setUpdated((now) => now || new Date(saved.readAt));
    });
  }, []);

  // Reads the week from Fuelin. fresh: true always asks Fuelin; otherwise a read from the last minute is used.
  const load = useCallback(async (fresh = false) => {
    if (loading.current) return;
    loading.current = true;
    try {
      setBusy(true);
      setStatus('');
      const w = await getWeeklyMacros({ fresh });
      setWeek(w);
      setUpdated(new Date(w.readAt));
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      loading.current = false;
      setBusy(false);
    }
  }, []);

  // Reads Fuelin again if signed in.
  const refresh = useCallback(async (fresh = false) => {
    const t = await getAccessToken().catch(() => null);
    setSignedIn(!!t);
    if (t) await load(fresh);
  }, [load]);

  // Fuelin can't tell the app when food is logged, so the app asks again:
  // 1. every time this tab is opened (unless it read Fuelin in the last minute),
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  // 2. every time Claire comes back to the app (for example after logging food in the Fuelin app),
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(true); });
    return () => sub.remove();
  }, [refresh]);

  // 3. and when she pulls the page down.
  async function pullToRefresh() {
    setPulling(true);
    await load(true);
    setPulling(false);
  }

  const today = todayISO();

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={signedIn
        ? <RefreshControl refreshing={pulling} onRefresh={pullToRefresh} colors={[colors.primary]} tintColor={colors.primary} />
        : undefined}
    >
      {!signedIn && (
        <Card style={styles.center}>
          <Text style={styles.bigEmoji}>📊</Text>
          <Text style={styles.cardTitle}>Connect your Fuelin account</Text>
          <Text style={[styles.centerText, { marginBottom: spacing.lg }]}>
            Sign in to see your macros for the week and get recipes that fit them.
          </Text>
          <AppButton title="Sign in to Fuelin" onPress={async () => {
            try { await signIn(); setSignedIn(true); load(true); } catch (e) { setStatus('Error: ' + e.message); }
          }} />
        </Card>
      )}

      {signedIn && !week && busy && <Text style={styles.status}>Loading this week…</Text>}
      {!!status && <Text style={styles.error}>{status}</Text>}
      {week && updated && (
        <Text style={styles.status}>
          Updated from Fuelin {updated.toDateString() === new Date().toDateString() ? '' : `on ${updated.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} `}at {updated.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · pull down to refresh
        </Text>
      )}

      {week && (
        <>
          <Card>
            <Text style={type.small}>Still to eat, today to Sunday ({week.daysAhead} {week.daysAhead === 1 ? 'day' : 'days'})</Text>
            <Text style={styles.hero}>{kcal(week.stillToEat).toLocaleString()} kcal</Text>
            <MacroPills protein={week.stillToEat.protein} carbs={week.stillToEat.carb} fat={week.stillToEat.fat} />
          </Card>

          <Card>
            <Text style={styles.cardTitle}>Week so far</Text>
            <Bar label="Calories" value={kcal(week.eaten)} goal={kcal(week.goal)} colour={macro.kcal.bar} unit="kcal" />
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
              <DayCalories day={d} today={today} />
              <View style={styles.miniRow}>
                <MiniBar letter="P" value={d.protein} goal={d.proteinGoal} colour={macro.protein.bar} />
                <MiniBar letter="C" value={d.carb} goal={d.carbGoal} colour={macro.carbs.bar} />
                <MiniBar letter="F" value={d.fat} goal={d.fatGoal} colour={macro.fat.bar} />
              </View>
            </Card>
          ))}

          <Card>
            <Text style={styles.cardTitle}>Trends</Text>
            <Trends week={week} />
          </Card>
        </>
      )}

      {/* Shown whenever signed in, even if loading failed, so an expired Fuelin sign-in can always be fixed. */}
      {signedIn && (
        <View style={styles.buttons}>
          <AppButton variant="secondary" title={busy ? 'Refreshing…' : '↻  Refresh'} busy={busy} onPress={() => load(true)} />
          <AppButton variant="outline" title="Sign out of Fuelin" onPress={async () => {
            await signOut(); await forgetWeek(); setSignedIn(false); setWeek(null); setStatus('');
          }} />
        </View>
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
  kcalRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  kcalLine: { ...type.small, fontSize: 14, color: colors.text, marginBottom: spacing.md },
  kcalActual: { fontWeight: '700' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingVertical: 3, paddingHorizontal: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeText: { fontSize: 13, fontWeight: '700' },
  miniText: { ...type.small, fontSize: 12, marginBottom: 4 },
  miniTrack: { height: 6, borderRadius: radius.pill, backgroundColor: colors.bg, flexDirection: 'row', overflow: 'hidden' },
  buttons: { gap: spacing.sm, marginTop: spacing.sm },
});

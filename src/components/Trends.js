// The Trends card on This week: calories against target, body weight and wellbeing, for the last week or month.
// It's closed until Claire opens it (the app remembers), so This week stays quick. Reads Fuelin only.
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTrends } from '../services/trends';
import { axisLabels } from '../utils/trends';
import { colors, macro, radius, spacing, type } from '../theme';
import { Card } from './ui';

const OPEN_KEY = 'trends_open';
const CHART_HEIGHT = 90;
const PERIODS = [{ key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }];
const n = (x) => Math.round(x).toLocaleString();

// A column chart. Each day's light column is the target (if any), and the coloured one is what was logged.
function Columns({ days, colour, max }) {
  const top = max || Math.max(1, ...days.map((d) => Math.max(d.value || 0, d.target || 0)));
  const h = (v) => Math.max(0, Math.min(1, (v || 0) / top)) * CHART_HEIGHT;
  const labels = axisLabels(days);
  return (
    <View>
      <View style={styles.chart}>
        {days.map((d) => (
          <View key={d.date} style={styles.col}>
            {d.target != null && <View style={[styles.target, { height: h(d.target) }]} />}
            {d.value != null && <View style={[styles.fill, { height: h(d.value), backgroundColor: colour }]} />}
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        {labels.map((l, i) => (
          <Text key={i} style={[styles.axisText, days.length > 7 && i === labels.length - 1 && { textAlign: 'right' }]} numberOfLines={1}>{l}</Text>
        ))}
      </View>
    </View>
  );
}

// A dot for each weigh-in, higher when heavier.
function WeightDots({ points }) {
  const ws = points.map((p) => p.weight);
  const lo = Math.min(...ws) - 0.5;
  const hi = Math.max(...ws) + 0.5;
  return (
    <View style={styles.chart}>
      {points.map((p) => (
        <View key={p.date} style={styles.col}>
          <View style={[styles.dot, { bottom: ((p.weight - lo) / (hi - lo)) * (CHART_HEIGHT - 10) }]} />
        </View>
      ))}
    </View>
  );
}

// "Protein  95 / 135 g a day" for the averages under the calories chart.
function AvgLine({ label, avg, unit, colour }) {
  if (avg.logged == null || avg.target == null) return null;
  return (
    <View style={styles.avgRow}>
      <View style={[styles.key, { backgroundColor: colour }]} />
      <Text style={styles.avgLabel}>{label}</Text>
      <Text style={type.small}>{n(avg.logged)} / {n(avg.target)} {unit}</Text>
    </View>
  );
}

// refreshKey: change it (e.g. to the time This week was read) to read the trends again while the card is open.
export default function Trends({ refreshKey }) {
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState('week');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  // Open it again if it was open last time.
  useEffect(() => {
    AsyncStorage.getItem(OPEN_KEY).then((v) => setOpen(v === 'yes'));
  }, []);

  const load = useCallback(() => {
    getTrends(period)
      .then((d) => { setData(d); setError(''); })
      .catch((e) => setError('Could not load trends: ' + e.message));
  }, [period]);

  useEffect(() => {
    if (open) load();
  }, [open, load, refreshKey]);

  function toggle() {
    const next = !open;
    setOpen(next);
    AsyncStorage.setItem(OPEN_KEY, next ? 'yes' : 'no');
  }

  const nu = data && data.nutrition;
  const wt = data && data.weight;
  const wb = data && data.wellbeing;

  return (
    <Card>
      <Pressable onPress={toggle} style={styles.header} accessibilityRole="button">
        <Text style={styles.title}>📈  Trends</Text>
        <Text style={styles.link}>{open ? 'Hide ▴' : 'Show ▾'}</Text>
      </Pressable>

      {open && (
        <>
          <View style={styles.periods}>
            {PERIODS.map((p) => (
              <Pressable
                key={p.key}
                onPress={() => setPeriod(p.key)}
                style={[styles.chip, p.key === period && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: p.key === period }}
              >
                <Text style={[styles.chipText, p.key === period && styles.chipTextOn]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!data && !error && <Text style={type.small}>Loading trends…</Text>}

          {nu && (
            <View style={styles.section}>
              <Text style={styles.sub}>Calories each day</Text>
              {nu.calories.logged != null && nu.calories.target != null && (
                <Text style={type.small}>Average {n(nu.calories.logged)} of {n(nu.calories.target)} kcal on days you logged</Text>
              )}
              <Columns days={nu.days.map((d) => ({ date: d.date, label: d.label, value: d.logged, target: d.target }))} colour={colors.primary} />
              <Text style={styles.legend}>Green: what you logged · grey: your target</Text>
              <AvgLine label="Protein a day" avg={nu.protein} unit="g" colour={macro.protein.bar} />
              <AvgLine label="Carbs a day" avg={nu.carb} unit="g" colour={macro.carbs.bar} />
              <AvgLine label="Fat a day" avg={nu.fat} unit="g" colour={macro.fat.bar} />
            </View>
          )}

          {wt && (
            <View style={styles.section}>
              <Text style={styles.sub}>Body weight</Text>
              {wt.points.length > 0 ? (
                <>
                  <Text style={type.small}>
                    Latest {wt.points[wt.points.length - 1].weight} {wt.unit}
                    {wt.change != null ? ` · ${wt.change > 0 ? '+' : ''}${wt.change} ${wt.unit} this ${period}` : ''}
                    {wt.goal != null ? ` · goal ${wt.goal} ${wt.unit}` : ''}
                  </Text>
                  <WeightDots points={wt.points} />
                </>
              ) : (
                <Text style={type.small}>{wt.note || `No weigh-ins this ${period}.`}</Text>
              )}
            </View>
          )}

          {wb && (
            <View style={styles.section}>
              <Text style={styles.sub}>Wellbeing</Text>
              {wb.hasData ? (
                <>
                  <Text style={type.small}>Daily score out of 100{wb.average != null ? ` · average ${n(wb.average)}` : ''}</Text>
                  <Columns days={wb.days} colour={macro.fat.bar} max={100} />
                </>
              ) : (
                <Text style={type.small}>No wellbeing check-ins this {period}. Add them in the Fuelin app to see them here.</Text>
              )}
            </View>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...type.heading },
  link: { color: colors.primary, fontWeight: '600' },
  periods: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 16 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, color: colors.text },
  chipTextOn: { color: '#FFFFFF', fontWeight: '600' },
  section: { marginTop: spacing.lg, gap: spacing.xs },
  sub: { ...type.body, fontWeight: '700' },
  chart: { height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginTop: spacing.sm },
  col: { flex: 1, height: CHART_HEIGHT, justifyContent: 'flex-end' },
  target: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.border, borderRadius: 3 },
  fill: { borderRadius: 3 },
  dot: { position: 'absolute', alignSelf: 'center', width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  axis: { flexDirection: 'row', gap: 3, marginTop: 4 },
  axisText: { flex: 1, fontSize: 10, color: colors.muted, textAlign: 'center' },
  legend: { ...type.small, fontSize: 12, marginBottom: spacing.xs },
  avgRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  key: { width: 10, height: 10, borderRadius: 5 },
  avgLabel: { ...type.body, fontSize: 15, flex: 1 },
  error: { color: colors.danger },
});

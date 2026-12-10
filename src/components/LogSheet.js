// The "Log this to Fuelin?" box. Nothing is sent to Fuelin until Claire taps "Yes, log it",
// and the last log can be taken back with Undo.
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { logFood, undoLastLog } from '../services/fuelinLog';
import { SLOTS, itemTotals } from '../utils/fuelinItems';
import { dayLabel } from '../utils/macros';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, MacroPills, Stepper } from './ui';

// Show it with {open && <LogSheet ... />} so it starts fresh each time it opens.
// name: what's being logged. day: YYYY-MM-DD. slot: the meal to start on (Lunch if not given).
// makeItems(servings): the Fuelin items for that many servings. onLogged(): called after a log or an undo.
export default function LogSheet({ name, day, slot: startSlot, makeItems, onClose, onLogged }) {
  const [slot, setSlot] = useState(SLOTS.includes(startSlot) ? startSlot : 'Lunch');
  const [servings, setServings] = useState(1);
  const [phase, setPhase] = useState('ask'); // ask, busy, logged, undoing, undone
  const [error, setError] = useState('');

  const items = makeItems(servings);
  const t = itemTotals(items);

  async function log() {
    try {
      setPhase('busy');
      setError('');
      await logFood({ slot, day, items });
      setPhase('logged');
      if (onLogged) onLogged();
    } catch (e) {
      setError('Fuelin said: ' + e.message);
      setPhase('ask');
    }
  }

  async function undo() {
    try {
      setPhase('undoing');
      setError('');
      await undoLastLog();
      setPhase('undone');
      if (onLogged) onLogged();
    } catch (e) {
      setError('Fuelin said: ' + e.message);
      setPhase('logged');
    }
  }

  const asking = phase === 'ask' || phase === 'busy';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {asking && (
            <>
              <Text style={type.heading}>Log this to Fuelin?</Text>
              <Text style={styles.name}>{name}</Text>
              <Text style={type.small}>{dayLabel(day)}</Text>

              <Text style={styles.label}>Meal</Text>
              <View style={styles.chips}>
                {SLOTS.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => setSlot(s)}
                    style={[styles.chip, s === slot && styles.chipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: s === slot }}
                  >
                    <Text style={[styles.chipText, s === slot && styles.chipTextOn]}>{s}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>How much you ate</Text>
              <View style={styles.row}>
                <Stepper value={servings} onChange={setServings} />
                <Text style={type.small}>{servings === 1 ? 'serving' : 'servings'}</Text>
              </View>

              <Text style={styles.label}>This adds</Text>
              <MacroPills calories={t.calories} protein={t.protein} carbs={t.carb} fat={t.fat} />

              {!!error && <Text style={styles.error}>{error}</Text>}
              <View style={styles.buttons}>
                <AppButton title={phase === 'busy' ? 'Logging…' : 'Yes, log it'} busy={phase === 'busy'} onPress={log} />
                <AppButton variant="outline" title="Cancel" disabled={phase === 'busy'} onPress={onClose} />
              </View>
            </>
          )}

          {(phase === 'logged' || phase === 'undoing') && (
            <>
              <Text style={type.heading}>✓ Logged to Fuelin</Text>
              <Text style={styles.done}>{name} is in your {slot} on {dayLabel(day)}. This week will update when you open it.</Text>
              {!!error && <Text style={styles.error}>{error}</Text>}
              <View style={styles.buttons}>
                <AppButton title="Done" disabled={phase === 'undoing'} onPress={onClose} />
                <AppButton variant="danger" title={phase === 'undoing' ? 'Undoing…' : 'Undo'} busy={phase === 'undoing'} onPress={undo} />
              </View>
            </>
          )}

          {phase === 'undone' && (
            <>
              <Text style={type.heading}>Taken back out</Text>
              <Text style={styles.done}>{name} has been removed from Fuelin.</Text>
              <View style={styles.buttons}>
                <AppButton title="Done" onPress={onClose} />
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: spacing.xl },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  name: { ...type.body, fontWeight: '700', marginTop: spacing.sm },
  label: { ...type.small, fontWeight: '600', marginTop: spacing.md, marginBottom: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, color: colors.text },
  chipTextOn: { color: '#FFFFFF', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  done: { ...type.body, marginTop: spacing.sm, lineHeight: 22 },
  error: { color: colors.danger, marginTop: spacing.md },
  buttons: { gap: spacing.sm, marginTop: spacing.lg },
});

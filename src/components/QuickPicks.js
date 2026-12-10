// "Meals you already eat" on the Recipes tab: Claire's saved meals and recent foods from Fuelin, as quick picks.
// Any of them can be logged to the chosen day (after "Yes, log it"), and saved meals can be added to the week.
// It's closed until Claire opens it (the app remembers), so Recipes stays quick.
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRecentFoods, getSavedMeals } from '../services/quickPicks';
import { loadMethods, methodError, methodKey, writeMethod } from '../services/method';
import { addToPlan } from '../services/plan';
import { canLog, recentFoodItems, savedMealItems, savedMealToRecipe } from '../utils/fuelinItems';
import { dayLabel, todayISO } from '../utils/macros';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, Card, MacroPills } from './ui';
import LogSheet from './LogSheet';
import RecipeDetails from './RecipeDetails';

const OPEN_KEY = 'quick_picks_open';
const TABS = [{ key: 'saved', label: 'Saved meals' }, { key: 'recent', label: 'Recent foods' }];

// One saved meal or recent food: name, what's in it, macros, and its buttons.
// Tap it to open the full ingredients (with amounts) and the Method tab. A saved meal has no method in Fuelin,
// so Claude can write one (savedSteps: the one written before; onWritten(key, steps) keeps a new one).
function Pick({ pick, kind, day, onLog, savedSteps, onWritten }) {
  const [added, setAdded] = useState(false);
  const [open, setOpen] = useState(false);
  const [writing, setWriting] = useState(false);
  const [writeError, setWriteError] = useState('');

  // A saved meal works like a recipe (with Fuelin's amounts). A recent food only has the names of what's in it.
  const recipe = kind === 'saved' ? savedMealToRecipe(pick) : null;
  const ingredients = recipe ? recipe.ingredients : (pick.bundledItems || []).map((item) => ({ item }));
  const servingsNote = recipe && recipe.servings > 1 ? `For all ${recipe.servings} servings` : '';
  const what = recipe
    ? (pick.foods || []).map((f) => f.name).join(', ')
    : (pick.bundledItems || []).join(', ') || [pick.brand, pick.amount].filter(Boolean).join(' · ');
  const m = recipe
    ? { calories: recipe.macrosPerServing.calories, protein: recipe.macrosPerServing.protein_g, carb: recipe.macrosPerServing.carbs_g, fat: recipe.macrosPerServing.fat_g }
    : { calories: Math.round(pick.calories || 0), protein: Math.round(pick.protein), carb: Math.round(pick.carb), fat: Math.round(pick.fat) };

  async function add() {
    await addToPlan(recipe, recipe.servings, day);
    setAdded(true);
  }

  // Asks Claude for the method once; it's kept on the phone after that.
  async function write() {
    try {
      setWriting(true);
      setWriteError('');
      const key = methodKey(pick);
      onWritten(key, await writeMethod(recipe, key));
    } catch (e) {
      setWriteError(methodError(e));
    } finally {
      setWriting(false);
    }
  }

  return (
    <View style={styles.pick}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button">
        <Text style={styles.name}>{pick.name}</Text>
        {!!what && !open && <Text style={styles.what} numberOfLines={2}>{what}</Text>}
        <MacroPills calories={m.calories} protein={m.protein} carbs={m.carb} fat={m.fat} />
        {ingredients.length > 0 && <Text style={styles.link2}>{open ? 'Hide recipe ▴' : 'Show recipe ▾'}</Text>}
      </Pressable>
      {open && (
        <RecipeDetails
          ingredients={ingredients}
          note={servingsNote}
          steps={recipe ? savedSteps : []}
          noMethod={recipe
            ? 'Fuelin doesn\'t keep a method for saved meals. Claude can write one from these ingredients.'
            : 'There\'s no method for this one.'}
          methodNote="Written by Claude from your ingredients."
          onWriteMethod={recipe ? write : undefined}
          writing={writing}
          methodError={writeError}
        />
      )}
      <View style={styles.buttons}>
        {canLog(day, todayISO()) && (
          <AppButton small variant="outline" title="📝  Log" onPress={() => onLog(pick, kind)} />
        )}
        {kind === 'saved' && (
          <AppButton
            small
            variant={added ? 'secondary' : 'outline'}
            title={added ? 'Added ✓' : 'Add to my week'}
            onPress={added ? undefined : add}
          />
        )}
      </View>
      {added && <Text style={styles.addedNote}>Added to {dayLabel(day)}. The ingredients are on your Shopping list.</Text>}
    </View>
  );
}

// day: the day chosen on Recipes (YYYY-MM-DD). onLogged(): called after a log or undo, to refresh the day.
export default function QuickPicks({ day, onLogged }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('saved');
  const [lists, setLists] = useState({ saved: null, recent: null });
  const [error, setError] = useState('');
  const [logging, setLogging] = useState(null);
  const [methods, setMethods] = useState({});

  useEffect(() => {
    AsyncStorage.getItem(OPEN_KEY).then((v) => setOpen(v === 'yes'));
  }, []);

  const load = useCallback(() => {
    loadMethods().then(setMethods).catch(() => {});
    Promise.all([getSavedMeals(), getRecentFoods()])
      .then(([saved, recent]) => { setLists({ saved, recent }); setError(''); })
      .catch((e) => setError('Could not load your meals: ' + e.message));
  }, []);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  function toggle() {
    const next = !open;
    setOpen(next);
    AsyncStorage.setItem(OPEN_KEY, next ? 'yes' : 'no');
  }

  const shown = lists[tab];

  return (
    <Card>
      <Pressable onPress={toggle} style={styles.header} accessibilityRole="button">
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>⭐  Meals you already eat</Text>
          <Text style={type.small}>From your Fuelin saved meals and recent foods</Text>
        </View>
        <Text style={styles.link}>{open ? 'Hide ▴' : 'Show ▾'}</Text>
      </Pressable>

      {open && (
        <>
          <View style={styles.tabs}>
            {TABS.map((t) => (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[styles.chip, t.key === tab && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: t.key === tab }}
              >
                <Text style={[styles.chipText, t.key === tab && styles.chipTextOn]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!shown && !error && <Text style={type.small}>Loading from Fuelin…</Text>}
          {shown && shown.length === 0 && (
            <Text style={type.small}>{tab === 'saved' ? 'No saved meals in Fuelin yet.' : 'Nothing logged recently.'}</Text>
          )}
          {shown && shown.map((p, n) => (
            <Pick
              key={tab + (p.id || p.name) + n}
              pick={p}
              kind={tab}
              day={day}
              onLog={(pick, kind) => setLogging({ pick, kind })}
              savedSteps={methods[methodKey(p)] || []}
              onWritten={(key, steps) => setMethods((m) => ({ ...m, [key]: steps }))}
            />
          ))}
        </>
      )}

      {logging && (
        <LogSheet
          name={logging.pick.name}
          day={day}
          makeItems={(s) => (logging.kind === 'saved' ? savedMealItems(logging.pick, s) : recentFoodItems(logging.pick, s))}
          onClose={() => setLogging(null)}
          onLogged={onLogged}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  link: { color: colors.primary, fontWeight: '600' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, color: colors.text },
  chipTextOn: { color: '#FFFFFF', fontWeight: '600' },
  pick: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, marginTop: spacing.md, gap: spacing.xs },
  name: { ...type.body, fontWeight: '700' },
  what: { ...type.small, marginBottom: spacing.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  addedNote: { ...type.small, color: colors.primaryDark },
  link2: { color: colors.primary, fontWeight: '600', marginTop: spacing.sm },
  error: { color: colors.danger, marginTop: spacing.sm },
});

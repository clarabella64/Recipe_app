// Recipes tab: pick a day, see what's still to eat that day, and ask Claude for a breakfast, lunch, snack
// and a choice of dinners. Recipes are saved for each day on the phone, and any of them can be added to the week.
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSavedWeek, getWeeklyMacros } from '../services/macros';
import { loadPrefs } from '../services/preferences';
import { getRecipes } from '../services/recipes';
import { addToPlan } from '../services/plan';
import { dayLabel, dayLeft, kcal, todayISO } from '../utils/macros';
import { colors, radius, spacing, type } from '../theme';
import { AppButton, Card, MacroPills, Stepper, Tag } from '../components/ui';
import LogSheet from '../components/LogSheet';
import QuickPicks from '../components/QuickPicks';
import RecipeDetails from '../components/RecipeDetails';
import { canLog, recipeItems } from '../utils/fuelinItems';
import { scaleIngredients } from '../utils/shoppingList';
import { sayTime, startStopwatch } from '../utils/stopwatch';

const SAVED = 'recipes_by_day'; // { '2026-12-14': [recipes], ... } kept on the phone
const DINNER_CHOICES = 3; // how many dinners to choose between each day
// The order meals are shown in on a day.
const MEAL_ORDER = { Breakfast: 0, Lunch: 1, Dinner: 2, Snack: 3 };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1); // "moderate carb" becomes "Moderate carb"

// One recipe card. Tap it to show the ingredients and method. The − / + sets servings, and the ingredient amounts
// change to match. The button adds it to that day in the plan, or updates the servings if it was already added.
// On today or an earlier day, "Log to Fuelin" opens the "Log this?" box. onLogged() runs after a log or undo.
function RecipeCard({ recipe, day, onLogged }) {
  const [open, setOpen] = useState(false);
  const [logging, setLogging] = useState(false);
  const [servings, setServings] = useState(recipe.servings);
  const [added, setAdded] = useState(false); // false, or the servings that were added
  const m = recipe.macrosPerServing;
  const upToDate = added === servings;

  async function add() {
    await addToPlan(recipe, servings, day);
    setAdded(servings);
  }

  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)}>
        <View style={styles.metaRow}>
          <Tag label={recipe.meal} />
          {!!recipe.cuisine && <Tag label={recipe.cuisine} bg={colors.bg} fg={colors.muted} />}
          <Text style={type.small}>⏱ {recipe.minutes} min · serves {recipe.servings}</Text>
        </View>
        <Text style={styles.name}>{recipe.name}</Text>
        <Text style={styles.perServing}>Per serving</Text>
        <MacroPills calories={m.calories} protein={m.protein_g} carbs={m.carbs_g} fat={m.fat_g} />
        <Text style={styles.link}>{open ? 'Hide recipe ▴' : 'Show recipe ▾'}</Text>
      </Pressable>

      {open && (
        <RecipeDetails
          ingredients={scaleIngredients(recipe.ingredients, recipe.servings, servings)}
          steps={recipe.steps}
          note={`For ${servings} ${servings === 1 ? 'serving' : 'servings'}`}
          methodNote={servings === recipe.servings ? undefined
            : `The method was written for ${recipe.servings} ${recipe.servings === 1 ? 'serving' : 'servings'}. Use the amounts on the Ingredients tab.`}
        />
      )}

      <View style={styles.divider} />
      <View style={styles.planRow}>
        <Stepper value={servings} onChange={setServings} />
        <Text style={styles.servingsLabel}>{servings === 1 ? 'serving' : 'servings'}</Text>
        <AppButton
          small
          style={{ flex: 1 }}
          variant={upToDate ? 'secondary' : 'primary'}
          title={upToDate ? 'Added ✓' : added ? 'Update my week' : 'Add to my week'}
          onPress={upToDate ? undefined : add}
        />
      </View>
      {upToDate && (
        <Text style={styles.addedNote}>Added to {dayLabel(day)}. The ingredients are on your Shopping list.</Text>
      )}
      {canLog(day, todayISO()) && (
        <AppButton small variant="outline" style={styles.logButton} title="📝  Log to Fuelin" onPress={() => setLogging(true)} />
      )}
      {logging && (
        <LogSheet
          name={recipe.name}
          day={day}
          slot={recipe.meal}
          makeItems={(n) => recipeItems(recipe, n)}
          onClose={() => setLogging(false)}
          onLogged={onLogged}
        />
      )}
    </Card>
  );
}

// The day dropdown: shows the chosen day, and opens a list of the week's days when tapped.
function DayPicker({ days, date, onPick }) {
  const [open, setOpen] = useState(false);
  const today = todayISO();
  return (
    <>
      <Pressable style={styles.picker} onPress={() => setOpen(true)} accessibilityRole="button">
        <View style={{ flex: 1 }}>
          <Text style={type.small}>Recipes for</Text>
          <Text style={styles.pickerDay}>{dayLabel(date)}{date === today ? ' (today)' : ''}</Text>
        </View>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={[type.heading, { marginBottom: spacing.sm }]}>Choose a day</Text>
            <ScrollView>
              {days.map((d) => (
                <Pressable
                  key={d.date}
                  style={[styles.option, d.date === date && styles.optionOn]}
                  onPress={() => { onPick(d.date); setOpen(false); }}
                >
                  <View style={styles.optionTop}>
                    <Text style={[styles.optionText, d.date < today && styles.past]}>{dayLabel(d.date)}</Text>
                    {d.date === today && <Tag label="Today" />}
                  </View>
                  {!!d.carbLevel && <Text style={type.small}>{cap(d.carbLevel)}</Text>}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

// The Recipes screen. Reads Fuelin's week when it opens, shows the chosen day's saved recipes, and asks for new ones.
export default function RecipesScreen() {
  const [week, setWeek] = useState(null);
  const [date, setDate] = useState(todayISO());
  const [byDay, setByDay] = useState({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SAVED).then((raw) => raw && setByDay(JSON.parse(raw)));
    // Show the last week read straight away, then the one from Fuelin (re-used if read in the last minute).
    getSavedWeek().then((saved) => saved && setWeek((now) => now || saved));
    getWeeklyMacros()
      .then((w) => {
        setWeek(w);
        // If today isn't in Fuelin's week, start on the first day.
        if (w.days.length && !w.days.some((d) => d.date === todayISO())) setDate(w.days[0].date);
      })
      .catch(() => setStatus('Sign in to Fuelin on the This week tab first, then come back here.'));
  }, []);

  const days = week ? week.days : [];
  const selected = days.find((d) => d.date === date);
  const left = selected ? dayLeft(selected) : null;
  const recipes = [...(byDay[date] || [])].sort((a, b) => (MEAL_ORDER[a.meal] ?? 9) - (MEAL_ORDER[b.meal] ?? 9));
  const dinnerCount = recipes.filter((r) => r.meal === 'Dinner').length;

  // Asks the recipe function for the chosen day's meals, then saves them for that day.
  async function suggest() {
    const seconds = startStopwatch(); // how long the whole wait takes, shown when the recipes arrive
    try {
      setBusy(true);
      setStatus('');
      // Read Fuelin again if the last read is over a minute old, so anything logged since counts.
      const fresh = await getWeeklyMacros();
      setWeek(fresh);
      const d = fresh.days.find((x) => x.date === date) || selected;
      const prefs = await loadPrefs();
      const found = await getRecipes({
        day: dayLabel(d.date),
        carbLevel: d.carbLevel,
        stillToEat: dayLeft(d),
        include: prefs.include,
        exclude: prefs.exclude,
        dietaryPreference: prefs.dietaryPreference,
        cuisines: prefs.cuisines,
        spice: prefs.spice,
        dinnerOptions: DINNER_CHOICES,
      });
      // Keep only this week's days, so old weeks don't pile up on the phone.
      const keep = {};
      for (const x of fresh.days) if (byDay[x.date]) keep[x.date] = byDay[x.date];
      const next = { ...keep, [date]: found };
      setByDay(next);
      AsyncStorage.setItem(SAVED, JSON.stringify(next));
      setStatus(`Ready in ${sayTime(seconds())}.`);
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  // After a log or undo, read Fuelin again so "Still to eat that day" is up to date.
  function refreshWeek() {
    getWeeklyMacros({ fresh: true }).then(setWeek).catch(() => {});
  }

  const isError = status.startsWith('Error');

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      {days.length > 0 && <DayPicker days={days} date={date} onPick={setDate} />}

      {left && (
        <Card>
          <View style={styles.metaRow}>
            <Text style={styles.leftTitle}>Still to eat that day</Text>
            {!!selected.carbLevel && <Tag label={cap(selected.carbLevel)} />}
          </View>
          <MacroPills calories={kcal(left)} protein={left.protein} carbs={left.carb} fat={left.fat} />
        </Card>
      )}

      {!!selected && (
        <AppButton
          title={busy ? 'Finding recipes…' : recipes.length ? '↻  New ideas for this day' : '✨  Suggest recipes for this day'}
          onPress={suggest}
          busy={busy}
        />
      )}
      {busy && <Text style={styles.status}>Asking Claude for a breakfast, lunch, snack and a choice of dinners. This can take a minute…</Text>}
      {!!status && <Text style={isError ? styles.error : styles.status}>{status}</Text>}

      {!!selected && recipes.length === 0 && !busy && (
        <Card style={styles.empty}>
          <Text style={styles.emptyEmoji}>🍳</Text>
          <Text style={styles.emptyTitle}>No recipes for this day yet</Text>
          <Text style={styles.emptyText}>
            Tap the button above to get a breakfast, lunch, snack and a choice of dinners that fit this day, using your foods, dinner styles and spice level from My foods.
          </Text>
        </Card>
      )}

      {!!selected && <QuickPicks day={date} onLogged={refreshWeek} />}

      {recipes.map((r, n) => (
        <React.Fragment key={date + r.name}>
          {r.meal === 'Dinner' && dinnerCount > 1 && (n === 0 || recipes[n - 1].meal !== 'Dinner') && (
            <Text style={styles.groupTitle}>🍽️  Dinner: choose one of {dinnerCount}</Text>
          )}
          <RecipeCard recipe={r} day={date} onLogged={refreshWeek} />
        </React.Fragment>
      ))}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  status: { ...type.small, textAlign: 'center' },
  error: { color: colors.danger, textAlign: 'center' },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  pickerDay: { ...type.heading, marginTop: 2 },
  chevron: { fontSize: 20, color: colors.primary },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: spacing.xl },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, maxHeight: '85%' },
  option: {
    gap: 2,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  optionTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  optionOn: { backgroundColor: colors.primarySoft },
  optionText: { ...type.body, fontWeight: '600' },
  past: { color: colors.muted, fontWeight: '400' },
  leftTitle: { ...type.body, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 40, marginBottom: spacing.sm },
  emptyTitle: { ...type.heading, marginBottom: spacing.xs },
  emptyText: { ...type.small, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  groupTitle: { ...type.heading, marginTop: spacing.sm },
  name: { ...type.heading, fontSize: 19, marginBottom: spacing.sm },
  perServing: { ...type.small, marginBottom: spacing.xs },
  link: { color: colors.primary, fontWeight: '600', marginTop: spacing.md },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  servingsLabel: { ...type.small, fontSize: 14, width: 56 },
  addedNote: { ...type.small, color: colors.primaryDark, marginTop: spacing.sm },
  logButton: { marginTop: spacing.sm },
});

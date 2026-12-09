# Step: tidy the "Choose a day" list

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: in the Recipes tab's **Choose a day** list, today's row has "Wednesday 9 Dec · today" and "moderate carb" on one line, so "moderate carb" runs off the edge (Claire's phone uses a large text size). This is the same fix as step 25: the carb level goes on its own line under the day, starting with a capital letter, and "today" becomes the same green **Today** label used on This week. The list also scrolls if it's ever taller than the screen.

While checking the rest of the app for the same problem, one more row could do it: the day and meal labels on the Shopping tab's meals card. It now wraps onto a second line instead of running off. Everything else already wraps.

Step 24 must be done first.

## 1. In `src/screens/RecipesScreen.js`

### 1a. A small helper to start the carb level with a capital letter

Find this:

```js
const MEAL_ORDER = { Breakfast: 0, Lunch: 1, Dinner: 2, Snack: 3 };
```

and replace it with:

```js
const MEAL_ORDER = { Breakfast: 0, Lunch: 1, Dinner: 2, Snack: 3 };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1); // "moderate carb" becomes "Moderate carb"
```

### 1b. Each day on two lines

Find this:

```js
            <Text style={[type.heading, { marginBottom: spacing.sm }]}>Choose a day</Text>
            {days.map((d) => (
              <Pressable
                key={d.date}
                style={[styles.option, d.date === date && styles.optionOn]}
                onPress={() => { onPick(d.date); setOpen(false); }}
              >
                <Text style={[styles.optionText, d.date < today && styles.past]}>
                  {dayLabel(d.date)}{d.date === today ? '  · today' : ''}
                </Text>
                {!!d.carbLevel && <Text style={type.small}>{d.carbLevel}</Text>}
              </Pressable>
            ))}
```

and replace it with:

```js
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
```

### 1c. The carb level label on the "Still to eat that day" card

Find this:

```js
            {!!selected.carbLevel && <Tag label={selected.carbLevel} />}
```

and replace it with:

```js
            {!!selected.carbLevel && <Tag label={cap(selected.carbLevel)} />}
```

### 1d. Styles

Find this:

```js
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
```

and replace it with:

```js
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, maxHeight: '85%' },
  option: {
    gap: 2,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  optionTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
```

## 2. In `src/screens/ShoppingScreen.js`

Find this:

```js
  planMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
```

and replace it with:

```js
  planMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
```

## 3. Check it

Claire runs these in the Mac **Terminal** app:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors (2 old warnings in `preferences.test.js` are fine). All tests should pass.

Press `r` in the Terminal window where Expo is running. On **Recipes**, tap the day at the top. Each day shows its name (with a green "Today" label on today), and "Moderate carb" on the line underneath. Nothing runs off the edge.

## 4. Commit

```bash
git add src/screens/RecipesScreen.js src/screens/ShoppingScreen.js steps/28-tidy-day-picker.md
git commit -m "Tidy the Choose a day list"
git push
```

Tell Claire: "The Choose a day list is tidied up."

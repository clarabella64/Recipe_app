# Step: tidy the day cards and the tab names

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: on Claire's phone (which uses a large text size), two things look untidy:

- On **This week**, today's card has the day name, the "Today" label and "moderate carb" on one line, so "moderate carb" runs off the right edge. Now the carb level goes on its own line under the day name, on every day card, starting with a capital letter ("Moderate carb").
- In the tab bar, "This week" is cut off as "This we…". The tab names now stay a fixed small size, so all five fit.

## 1. Day cards, in `src/screens/WeekScreen.js`

### 1a. Move the carb level onto its own line

Find this:

```js
              <View style={styles.dayTop}>
                <Text style={styles.dayName}>{dayLabel(d.date)}</Text>
                {d.date === today && <Tag label="Today" />}
                <View style={{ flex: 1 }} />
                {!!d.carbLevel && <Text style={type.small}>{d.carbLevel}</Text>}
              </View>
```

and replace it with:

```js
              <View style={styles.dayTop}>
                <Text style={styles.dayName}>{dayLabel(d.date)}</Text>
                {d.date === today && <Tag label="Today" />}
              </View>
              {!!d.carbLevel && (
                <Text style={styles.carbLevel}>{d.carbLevel.charAt(0).toUpperCase() + d.carbLevel.slice(1)}</Text>
              )}
```

### 1b. Styles

Find this:

```js
  dayTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
```

and replace it with:

```js
  dayTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  carbLevel: { ...type.small, marginTop: 2, marginBottom: spacing.md },
```

## 2. Tab names, in `App.js`

Find this:

```js
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
```

and replace it with:

```js
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          tabBarAllowFontScaling: false, // keeps "This week" from being cut off when the phone's text size is large
```

## 3. Check it

Claire runs these in the Mac **Terminal** app:

```bash
cd ~/Recipe_app
npx expo lint
npm test
```

Lint should show no errors (2 old warnings in `preferences.test.js` are fine). All tests should pass.

Press `r` in the Terminal window where Expo is running. On the **This week** tab:

1. Every day card shows the day name (and "Today" on today's card) on the first line, and "Moderate carb" (or similar) on its own line under it. Nothing runs off the edge.
2. The first tab says "This week" in full.

## 4. Commit

```bash
git add App.js src/screens/WeekScreen.js steps/25-tidy-day-cards.md
git commit -m "Tidy day cards and tab names"
git push
```

Tell Claire: "The day cards and tab names are tidied up."

# Speed targets for the Recipe App

These are the app's speed rules (non-functional requirements, or NFRs). They say how long each thing should take on
Claire's phone, so we can tell if the app is quick enough and spot when a change makes it slower.

Measure on the phone, on normal home Wi-Fi or 4G. The app shows the time itself:
"Ready in … seconds" under the Recipes button, and "Answered in … seconds" under each Coach reply.
Take the middle of 3 tries.

## The targets

| What you do | Usually within | Never more than |
|---|---|---|
| Open the app or switch tab: numbers show (the last ones saved on the phone) | 1 second | 2 seconds |
| Pull down or tap Refresh on This week: fresh numbers from Fuelin | 3 seconds | 8 seconds |
| Recipes: "Suggest recipes for this day" | 30 seconds | 60 seconds |
| Coach: answer to a simple question, like "How am I doing this week?" | 20 seconds | 45 seconds |
| Saved meal: "Write the method with Claude" | 15 seconds | 30 seconds |

## Rules that go with them

1. Any wait over 2 seconds shows a message that says what is happening.
2. Faster must not mean worse: a day's recipes still add up to close to what's left to eat,
   and foods on the "never" list are never used.
3. Faster must not cost more: the Anthropic bill for a normal week stays the same or goes down.
4. If a target is missed 3 times in a row, it is a bug: write down which screen and how long it took.

## My timings

Fill this in before and after the speed steps (41 to 44).

| What | Before (step 41) | After (step 44) |
|---|---|---|
| Suggest recipes for a day |  |  |
| Coach: "How am I doing on my macros this week?" |  |  |
| Switch to This week and back |  |  |

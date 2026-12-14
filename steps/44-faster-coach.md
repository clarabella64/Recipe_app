# Step 44: a quicker Coach

This step has two parts. **Part 1 is for the AI assistant (Copilot). Part 2 is for Claire** in the Mac Terminal app and on her phone.

Claire pastes into Copilot: "Follow the instructions in steps/44-faster-coach.md exactly."

Why: the Coach was thinking at "medium" and could read many things from Fuelin before answering, and its answers could be long. All of that is waiting time.

Now the Coach:
- thinks lightly ("low" effort), which also means fewer Fuelin reads,
- answers in about 150 words at most, unless you ask for a full meal plan,
- reads only the Fuelin data the question needs.

## Part 1 (Copilot)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Never add or commit `.env`.

### 1a. Changes in `functions/index.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
- Keep answers short and easy to read on a phone. Use plain text, not tables.
```

Replace it with:

```js
- Keep answers short and easy to read on a phone: about 150 words at most, unless the
  athlete asks for a full meal plan. Use plain text, not tables.
- Read only the Fuelin data the question needs, usually one or two tools.
```

**Change 2.** Find:

```js
        output_config: { effort: 'medium' },
```

Replace it with:

```js
        output_config: { effort: 'low' }, // light thinking: quicker answers and fewer Fuelin reads
```


### 1b. Changes in `functions/index.test.js`

Make each change below. Each "find" text appears exactly once in the file.

**Change 1.** Find:

```js
  test('connects Claude to Fuelin with the token the app sent
```

Replace it with:

```js
  test('thinks lightly and keeps answers short, so replies come back quickly', async () => {
    await ask({ fuelinToken: 't', chat });
    expect(call().output_config.effort).toBe('low');
    expect(call().system).toContain('about 150 words at most');
  });

  test('connects Claude to Fuelin with the token the app sent
```


### 1c. Check

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (279 tests: 1 new).
If anything fails, fix only what this step changed, then run it again.

### 1d. Commit

```bash
git add functions/index.js functions/index.test.js steps/44-faster-coach.md
git commit -m "Coach: lighter thinking, shorter answers"
git push
```

Then stop and tell Claire: "Part 1 is done. Now do Part 2."

## Part 2 (Claire): put the Coach online, time it, and update the phone and web apps

1. In the Mac **Terminal** app:

   ```bash
   cd ~/Recipe_app
   firebase deploy --only functions:askCoach
   ```

   It should finish with "Deploy complete!".

2. Start the app (`npx expo start`, scan the QR code). On **Coach**, ask "How am I doing on my macros this week?" 3 times (close and open the app between tries). Write down the middle "Answered in … seconds".
3. Fill in the "After" column in `docs/speed-targets.md`, or paste your before and after times in the Claude thread.
4. When you're happy, update the web app with `npm run web:deploy`, and the Android app with `eas build -p android --profile preview` (then install it as in step 37). The two functions are already live for every version of the app.

## Done when

- ☐ `npm run test:regression` passes (279 tests)
- ☐ Committed and pushed
- ☐ Deployed, and you have "after" times for Recipes and the Coach

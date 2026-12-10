# Step: clear messages when Claude can't answer

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: when Claude (the Anthropic API) fails inside a Cloud Function, the app only shows "INTERNAL", which doesn't say what went wrong. Now all three functions (recipes, Coach and the new method writer) turn the error into a clear message, and write the full error to the function's log:

- Account limit reached or no credit: "Your Anthropic account has reached its monthly limit. Raise it in the Anthropic Console (Settings, then Limits), or wait until next month."
- Key not working: "The Anthropic key is not working. Check the ANTHROPIC_API_KEY secret in Firebase."
- Claude busy: "Claude is busy right now. Try again in a minute."
- Anything else: "Claude could not answer: " and Claude's own reason.

Step 34 must be done first.

## 1. In `functions/index.js`

### 1a. Add the error helper under the key

Find this:

```js
const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');
```

and replace it with:

```js
const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');

// Turns an error from Claude (the Anthropic API) into a clear message for the app, instead of "INTERNAL".
// The full error is written to the function's log (see it with: firebase functions:log).
function claudeError(e) {
  if (e instanceof HttpsError) return e;
  const status = e && e.status;
  const msg = String((e && e.error && e.error.error && e.error.error.message) || (e && e.message) || '');
  logger.error('Claude call failed', { status, message: msg });
  if (/usage limit|spend limit|credit balance|billing/i.test(msg)) {
    return new HttpsError('resource-exhausted',
      'Your Anthropic account has reached its monthly limit. Raise it in the Anthropic Console (Settings, then Limits), or wait until next month.');
  }
  if (status === 401 || status === 403) {
    return new HttpsError('failed-precondition', 'The Anthropic key is not working. Check the ANTHROPIC_API_KEY secret in Firebase.');
  }
  if (status === 429 || status === 529 || status >= 500) {
    return new HttpsError('unavailable', 'Claude is busy right now. Try again in a minute.');
  }
  return new HttpsError('unknown', 'Claude could not answer: ' + (msg.slice(0, 200) || 'unknown error'));
}

// Wraps a function's work so any Claude error reaches the app as a clear message.
const withClearErrors = (handler) => async (request) => {
  try {
    return await handler(request);
  } catch (e) {
    throw claudeError(e);
  }
};
```

### 1b. Wrap the start of suggestRecipes

Find this:

```js
exports.suggestRecipes = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 300, memory: '512MiB', region: 'europe-west2' },
  async (request) => {
```

and replace it with:

```js
exports.suggestRecipes = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 300, memory: '512MiB', region: 'europe-west2' },
  withClearErrors(async (request) => {
```

### 1c. And the end of suggestRecipes

Find this:

```js
    return response.parsed_output; // { recipes: [...] }
  },
);
```

and replace it with:

```js
    return response.parsed_output; // { recipes: [...] }
  }),
);
```

### 1d. Wrap the start of askCoach

Find this:

```js
exports.askCoach = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 300, memory: '512MiB', region: 'europe-west2' },
  async (request) => {
```

and replace it with:

```js
exports.askCoach = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 300, memory: '512MiB', region: 'europe-west2' },
  withClearErrors(async (request) => {
```

### 1e. And the end of askCoach

Find this:

```js
    throw new HttpsError('deadline-exceeded', 'That took too long. Try a shorter question.');
  },
);
```

and replace it with:

```js
    throw new HttpsError('deadline-exceeded', 'That took too long. Try a shorter question.');
  }),
);
```

### 1f. Wrap the start of writeMethod

Find this:

```js
exports.writeMethod = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 120, region: 'europe-west2' },
  async (request) => {
```

and replace it with:

```js
exports.writeMethod = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 120, region: 'europe-west2' },
  withClearErrors(async (request) => {
```

### 1g. And the end of writeMethod

Find this:

```js
    return response.parsed_output; // { steps: [...] }
  },
);
```

and replace it with:

```js
    return response.parsed_output; // { steps: [...] }
  }),
);
```

## 2. In `src/services/method.js`

### 2a. Also spot the limit from the error code

Find this:

```js
// Turns a Cloud Function error into a plain message, e.g. when the Anthropic account has run out of credit.
export function methodError(e) {
  const msg = (e && e.message) || '';
  if (/credit|billing|limit|quota|429|resource-exhausted/i.test(msg)) {
```

and replace it with:

```js
// Turns a Cloud Function error into a plain message, e.g. when the Anthropic account has reached its limit.
export function methodError(e) {
  const msg = (e && e.message) || '';
  const code = (e && e.code) || '';
  if (/resource-exhausted/.test(code) || /credit|billing|limit|quota|429|resource-exhausted/i.test(msg)) {
```

## 3. Tests

### 3a. Replace everything in `functions/writeMethod.test.js` with exactly this code

```js
// Unit tests for the writeMethod Cloud Function (functions/index.js), with Anthropic mocked so nothing leaves the machine.
const mockParse = jest.fn();
jest.mock('@anthropic-ai/sdk', () => ({
  Anthropic: jest.fn(() => ({ messages: { parse: mockParse } })),
}));
jest.mock('firebase-functions/logger', () => ({ warn: jest.fn(), info: jest.fn(), error: jest.fn() }));

process.env.ANTHROPIC_API_KEY = 'test-key';
const { Anthropic } = require('@anthropic-ai/sdk');
const { writeMethod } = require('./index');

const auth = { uid: 'u1' };
const write = (data) => writeMethod.run({ data, auth });
const prompt = () => mockParse.mock.calls[0][0].messages[0].content;
const MEAL = { name: 'Chicken curry', servings: 1, ingredients: [{ quantity: 150, unit: 'g', item: 'Chicken breast' }, { item: 'Paneer' }] };

beforeEach(() => {
  jest.clearAllMocks();
  mockParse.mockResolvedValue({ stop_reason: 'end_turn', parsed_output: { steps: ['Heat the rice.', 'Serve.'] } });
});

test('refuses callers who are not signed in to Firebase', async () => {
  await expect(writeMethod.run({ data: MEAL })).rejects.toMatchObject({ code: 'unauthenticated' });
  expect(mockParse).not.toHaveBeenCalled();
});

test('refuses a meal with no ingredients', async () => {
  await expect(write({ name: 'Empty' })).rejects.toMatchObject({ code: 'invalid-argument' });
  await expect(write({ name: 'Odd', ingredients: 'rice' })).rejects.toMatchObject({ code: 'invalid-argument' });
  expect(mockParse).not.toHaveBeenCalled();
});

test('uses the secret key and Opus at low effort, sends the meal and its ingredients, and returns the steps', async () => {
  expect(await write(MEAL)).toEqual({ steps: ['Heat the rice.', 'Serve.'] });
  expect(Anthropic).toHaveBeenCalledWith({ apiKey: 'test-key' });
  expect(mockParse.mock.calls[0][0]).toMatchObject({ model: 'claude-opus-5-5', max_tokens: 8000 });
  expect(mockParse.mock.calls[0][0].output_config.effort).toBe('low');
  expect(mockParse.mock.calls[0][0].output_config.format).toBeDefined();
  expect(prompt()).toContain('"Chicken curry" (1 serving(s))');
  expect(prompt()).toContain('- 150 g Chicken breast');
  expect(prompt()).toContain('- Paneer');
});

test('a missing servings count is sent as 1', async () => {
  await write({ name: 'Bowl', servings: 'lots', ingredients: [{ item: 'Oats' }] });
  expect(prompt()).toContain('"Bowl" (1 serving(s))');
});

test('says to try again when Claude refuses or sends nothing', async () => {
  mockParse.mockResolvedValue({ stop_reason: 'refusal', parsed_output: null });
  await expect(write(MEAL)).rejects.toMatchObject({ code: 'unavailable' });
  mockParse.mockResolvedValue({ stop_reason: 'end_turn', parsed_output: null });
  await expect(write(MEAL)).rejects.toMatchObject({ code: 'unavailable' });
});

// Errors from Claude reach the app as clear messages (the same for all three functions).
describe('clear errors from Claude', () => {
  const apiError = (status, message) => Object.assign(new Error(`${status} ${message}`), {
    status, error: { error: { message } },
  });

  test('a reached usage limit or empty credit says so', async () => {
    mockParse.mockRejectedValue(apiError(400, 'You have reached your specified API usage limits.'));
    await expect(write(MEAL)).rejects.toMatchObject({ code: 'resource-exhausted', message: expect.stringMatching(/monthly limit/) });
    mockParse.mockRejectedValue(apiError(400, 'Your credit balance is too low to access the Anthropic API.'));
    await expect(write(MEAL)).rejects.toMatchObject({ code: 'resource-exhausted' });
  });

  test('a bad key, a busy Claude, and anything else each get their own message', async () => {
    mockParse.mockRejectedValue(apiError(401, 'invalid x-api-key'));
    await expect(write(MEAL)).rejects.toMatchObject({ code: 'failed-precondition', message: expect.stringMatching(/ANTHROPIC_API_KEY/) });
    mockParse.mockRejectedValue(apiError(529, 'Overloaded'));
    await expect(write(MEAL)).rejects.toMatchObject({ code: 'unavailable', message: 'Claude is busy right now. Try again in a minute.' });
    mockParse.mockRejectedValue(apiError(429, 'rate_limit_error'));
    await expect(write(MEAL)).rejects.toMatchObject({ code: 'unavailable' });
    mockParse.mockRejectedValue(new Error('socket hang up'));
    await expect(write(MEAL)).rejects.toMatchObject({ code: 'unknown', message: 'Claude could not answer: socket hang up' });
    mockParse.mockRejectedValue({});
    await expect(write(MEAL)).rejects.toMatchObject({ code: 'unknown', message: 'Claude could not answer: unknown error' });
  });

  test('suggestRecipes gets the same clear message', async () => {
    const { suggestRecipes } = require('./index');
    mockParse.mockRejectedValue(apiError(400, 'You have reached your specified API usage limits.'));
    await expect(suggestRecipes.run({ data: {}, auth })).rejects.toMatchObject({ code: 'resource-exhausted' });
  });
});
```

### 3b. In `src/services/method.test.js`

#### Add one check

Find this:

```js
  expect(methodError(new Error('resource-exhausted'))).toMatch(/reached its monthly limit/);
```

and replace it with:

```js
  expect(methodError(new Error('resource-exhausted'))).toMatch(/reached its monthly limit/);
  expect(methodError({ code: 'functions/resource-exhausted', message: 'Your Anthropic account has reached its monthly limit.' })).toMatch(/reached its monthly limit/);
```

## 4. Check it

In the Mac Terminal app, in the Recipe_app folder, run:

```
npm run test:regression
```

It must finish with no lint errors and every test passing. If anything fails, fix only what this step added, then run it again.

## 5. Put the functions online

Tell Claire to run this in the Mac Terminal app, in the Recipe_app folder. It updates all three functions:

```
firebase deploy --only functions
```

It should finish with "Deploy complete!".

## 6. Finish

Don't commit yet. Tell Claire to tap **✨ Write the method with Claude** again. If something is still wrong, the red message now says what it is (for example that the Anthropic account has reached its monthly limit). When the method appears, commit with the message "Clear messages when Claude can't answer" and push.

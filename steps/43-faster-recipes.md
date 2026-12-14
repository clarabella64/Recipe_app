# Step 43: recipes in about the time of one meal

This step has two parts. **Part 1 is for the AI assistant (Copilot). Part 2 is for Claire** in the Mac Terminal app and on her phone.

Claire pastes into Copilot: "Follow the instructions in steps/43-faster-recipes.md exactly."

Why: this is the biggest wait in the app. When you tap "Suggest recipes for this day", the app asked Claude to write all 6 recipes (breakfast, lunch, snack and 3 dinners), with every ingredient and step, in one long answer, while thinking at "medium". Claude writes one word after another, so a long answer means a long wait, and nothing shows until it is all done.

Now the recipe function:
- asks for Breakfast, Lunch, Snack and the Dinners as 4 smaller requests at the same time, so the wait is about as long as the longest single meal, not the whole day,
- gives each meal its share of what's still to eat that day (Breakfast 25%, Lunch 30%, Snack 10%, Dinner 35%), so the day still adds up,
- asks Claude to think lightly ("low" effort) and keep the method to 6 short steps at most,
- still shows the meals that came back if one of the 4 fails.

It uses the same model (Claude Opus 5.5) and about the same amount of writing, so it should cost about the same or a little less.

## Part 1 (Copilot)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else. Never add or commit `.env`.

### 1a. Replace everything in `functions/index.js` with exactly this code

```js
// Recipe App Cloud Functions.
// suggestRecipes: asks Claude for recipes that fit the macros still to eat (this week, or one chosen day).
// askCoach: the nutrition coach chat, further down.
// writeMethod: writes the cooking steps for a saved meal that only has ingredients, at the end.
// The Anthropic key is a Firebase secret (ANTHROPIC_API_KEY) and never ships in the app.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const { Anthropic } = require('@anthropic-ai/sdk');
const { zodOutputFormat } = require('@anthropic-ai/sdk/helpers/zod');
const { z } = require('zod');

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

// The exact shape Claude must answer in (checked with zod), so the app always gets the fields it needs.
const Ingredient = z.object({
  item: z.string(),
  quantity: z.number(),
  unit: z.string(),
  aisle: z.string(),
});
const Recipe = z.object({
  name: z.string(),
  meal: z.string(),
  cuisine: z.string(),
  servings: z.number(),
  minutes: z.number(),
  ingredients: z.array(Ingredient),
  steps: z.array(z.string()),
  macrosPerServing: z.object({
    calories: z.number(),
    protein_g: z.number(),
    carbs_g: z.number(),
    fat_g: z.number(),
  }),
});
const RecipeList = z.object({ recipes: z.array(Recipe) });

// How big a share of the day's food each meal gets when the meals are written one at a time.
// They add up to 1 with one Dinner (only one Dinner is eaten, however many there are to choose from).
const MEAL_SHARE = { Breakfast: 0.25, Lunch: 0.3, Snack: 0.1, Dinner: 0.35 };

// Called from the app (signed in to Firebase). Input: stillToEat, include, exclude, dietaryPreference, and for one
// day also day, carbLevel, cuisines, spice and dinnerOptions. Returns { recipes: [...] }.
// For one day, Breakfast, Lunch, Snack and the Dinners are written at the same time (4 smaller requests side by
// side), so the wait is about as long as one meal, not the whole day.
exports.suggestRecipes = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 300, memory: '512MiB', region: 'europe-west2' },
  withClearErrors(async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
    const {
      stillToEat = {},
      daysAhead = 1,
      include = [],
      exclude = [],
      dietaryPreference = 'omnivore',
      count = 5,
      day = '', // e.g. "Monday 14 Dec". When set, plan that one day.
      carbLevel = '', // Fuelin's carb level for that day, e.g. "Low carb"
      cuisines = [], // dinner styles, e.g. ['Mexican', 'Indian']. Empty means any style.
      spice = 'mild', // 'none' | 'mild' | 'medium' | 'hot'
      dinnerOptions = 1, // how many dinners to choose between
    } = request.data || {};

    const dinners = Math.max(1, Math.min(4, Number(dinnerOptions) || 1));
    const SPICE = {
      none: 'no chilli heat at all',
      mild: 'mild (a little warmth at most)',
      medium: 'medium spicy',
      hot: 'hot and spicy',
    };
    // The rules every request shares.
    const rules =
      `Diet: ${dietaryPreference}.\n` +
      `Spice level for every recipe: ${SPICE[spice] || SPICE.mild}.\n` +
      (cuisines.length
        ? `Dinner styles to use: ${cuisines.join(', ')}. Make each Dinner a different one of these styles where possible.\n`
        : 'Any dinner style is fine.\n') +
      'Put the cuisine style of each recipe (for example Mexican, Italian or British) in "cuisine".\n' +
      `Try to use these foods: ${include.join(', ') || 'no preference'}.\n` +
      `Never use these foods or anything made from them: ${exclude.join(', ') || 'none'}.\n` +
      'Use metric quantities, realistic macros per serving, a UK supermarket aisle for each ingredient ' +
      '(Fruit & veg, Meat, Dairy, Bakery, Tins & jars, Dried goods, Frozen, Herbs & spices, Other), ' +
      'and at most 6 short, clear steps.';

    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
    // One request to Claude. Light thinking and a smaller limit keep it quick. Returns the list of recipes.
    const ask = async (what) => {
      const response = await client.messages.parse({
        model: 'claude-opus-5-5',
        max_tokens: 8000,
        output_config: { effort: 'low', format: zodOutputFormat(RecipeList) },
        messages: [{ role: 'user', content: what + rules }],
      });
      if (response.stop_reason === 'refusal' || !response.parsed_output) {
        logger.warn('No recipes returned', { stop_reason: response.stop_reason });
        throw new HttpsError('unavailable', 'No recipes came back. Try again.');
      }
      return response.parsed_output.recipes;
    };

    // No day: one request for a mix of recipes over the days ahead.
    if (!day) {
      const recipes = await ask(
        `Suggest ${count} different recipes (a mix of breakfast, lunch and dinner) for an endurance athlete in the UK.\n` +
        `Still to eat over the next ${daysAhead} day(s): protein ${stillToEat.protein || 0} g, ` +
        `carbs ${stillToEat.carb || 0} g, fat ${stillToEat.fat || 0} g. Size each serving so a day of meals fits that.\n`,
      );
      return { recipes };
    }

    // One day: each meal is asked for at the same time, sized to its share of what's still to eat.
    const share = (meal) => {
      const s = MEAL_SHARE[meal];
      const g = (n) => Math.round((Number(n) || 0) * s);
      return `protein ${g(stillToEat.protein)} g, carbs ${g(stillToEat.carb)} g, fat ${g(stillToEat.fat)} g`;
    };
    const intro =
      `This is part of one day of eating for ${day}, for an endurance athlete in the UK.` +
      `${carbLevel ? ` Fuelin carb level that day: ${carbLevel}.` : ''}\n`;
    const parts = [
      intro + `Write exactly 1 recipe: a Breakfast (put that word in "meal"). One serving should give about ${share('Breakfast')}.\n`,
      intro + `Write exactly 1 recipe: a Lunch (put that word in "meal"). One serving should give about ${share('Lunch')}.\n`,
      intro + `Write exactly 1 recipe: a Snack (put that word in "meal"). One serving should give about ${share('Snack')}.\n`,
      intro +
        (dinners > 1
          ? `Write exactly ${dinners} different Dinner options to choose between (put "Dinner" in "meal"). ` +
            `Only one will be eaten, so one serving of each should give about ${share('Dinner')}.\n`
          : `Write exactly 1 recipe: a Dinner (put that word in "meal"). One serving should give about ${share('Dinner')}.\n`),
    ];
    const results = await Promise.allSettled(parts.map(ask));
    const recipes = results.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value);
    // If every meal failed, show the first error. If only some failed, show the meals that came back.
    if (recipes.length === 0) throw results[0].reason;
    return { recipes };
  }),
);

// askCoach: Claire's nutrition agent (ported from my-agent/nutrition_agent.py).
// Claude reads her Fuelin plan through Anthropic's MCP connector, using the
// Fuelin sign-in the app sends with each question. The token is never stored.
const FUELIN_MCP_URL = 'https://mcp.fuelin.com/mcp';

// Only Fuelin tools that READ data. Every other Fuelin tool stays switched off.
const FUELIN_READ_TOOLS = [
  'whoami', 'get_day', 'get_meal', 'get_days', 'get_week_summary',
  'get_nutrition_trends', 'get_wellbeing_trend', 'get_bodyweight_trend',
  'suggest_food_for_slot', 'get_recent_foods', 'get_upcoming_races',
  'get_test_results', 'get_dietary_profile', 'get_saved_meals',
];

// The coach's instructions (system prompt), with today's date and Claire's food choices filled in.
function coachInstructions(today, include, exclude) {
  return `You are a sports nutrition assistant for an endurance athlete who uses Fuelin.
Today is ${today}.

How to work:
- Always read the athlete's Fuelin plan, meal targets and workouts with your tools
  before giving numbers. Never invent macro targets: Fuelin's targets come first.
- Match carbohydrate to training load: use Fuelin's carb levels (lower, moderate,
  higher, zero) for each meal, and put more carbohydrate around hard or long sessions.
- Respect the athlete's food preferences and foods to avoid.
  Foods they like to include: ${include.join(', ') || 'none given'}.
  Foods they never want: ${exclude.join(', ') || 'none given'}.
- For meal plans, give each meal with foods, rough portions, and its protein,
  carbohydrate and fat in grams next to Fuelin's target for that meal.
- You can only read Fuelin. If asked to log food or change anything, say they need
  to do that in the Fuelin app.
- Keep answers short and easy to read on a phone. Use plain text, not tables.
- You give general sports nutrition guidance, not medical advice.`;
}

// Called from the app with { fuelinToken, chat, include, exclude }. Returns { reply }.
exports.askCoach = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 300, memory: '512MiB', region: 'europe-west2' },
  withClearErrors(async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
    const { fuelinToken, chat = [], include = [], exclude = [] } = request.data || {};
    if (!fuelinToken) throw new HttpsError('failed-precondition', 'Sign in to Fuelin first.');
    if (!Array.isArray(chat) || chat.length === 0) throw new HttpsError('invalid-argument', 'Ask a question first.');

    // chat = [{ role: 'user' | 'assistant', text: '...' }], oldest first, last one from the user.
    const messages = chat.slice(-20).map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.text || ''),
    }));

    const configs = {};
    for (const name of FUELIN_READ_TOOLS) configs[name] = { enabled: true };

    const today = new Date().toLocaleDateString('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London',
    });
    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });

    // Claude may pause a long turn; when it does, send the conversation back so it carries on.
    for (let round = 0; round < 4; round++) {
      const response = await client.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        output_config: { effort: 'medium' },
        betas: ['mcp-client-2025-11-20', 'server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: coachInstructions(today, include, exclude),
        mcp_servers: [{ type: 'url', url: FUELIN_MCP_URL, name: 'fuelin', authorization_token: fuelinToken }],
        tools: [{ type: 'mcp_toolset', mcp_server_name: 'fuelin', default_config: { enabled: false }, configs }],
        messages,
      });

      if (response.stop_reason === 'pause_turn') {
        messages.push({ role: 'assistant', content: response.content });
        continue;
      }
      if (response.stop_reason === 'refusal') {
        return { reply: 'Sorry, I can\'t help with that one. Try asking another way.' };
      }
      const reply = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
      const fuelinError = response.content.some((b) => b.type === 'mcp_tool_result' && b.is_error);
      if (!reply && fuelinError) throw new HttpsError('unauthenticated', 'Fuelin sign-in expired. Sign in again.');
      return { reply: reply || 'I had nothing to say to that. Try asking another way.' };
    }
    throw new HttpsError('deadline-exceeded', 'That took too long. Try a shorter question.');
  }),
);

// writeMethod: writes cooking steps for a meal that only has a list of foods (a Fuelin saved meal).
// The app saves the answer on the phone, so each meal is only written once.
const Method = z.object({ steps: z.array(z.string()) });

// Called from the app with { name, servings, ingredients: [{ quantity, unit, item }] }. Returns { steps: [...] }.
exports.writeMethod = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 120, region: 'europe-west2' },
  withClearErrors(async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
    const { name = '', servings = 1, ingredients = [] } = request.data || {};
    if (!Array.isArray(ingredients) || ingredients.length === 0) {
      throw new HttpsError('invalid-argument', 'There are no ingredients to write a method from.');
    }
    const list = ingredients
      .slice(0, 40)
      .map((i) => `- ${[i.quantity, i.unit, i.item].filter((x) => x != null && x !== '').join(' ')}`)
      .join('\n');

    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 8000,
      output_config: { effort: 'low', format: zodOutputFormat(Method) },
      messages: [{
        role: 'user',
        content:
          `Write a short, clear method for "${String(name).slice(0, 100)}" (${Number(servings) || 1} serving(s)), ` +
          'for a home cook in the UK. Use only these ingredients, in these amounts:\n' +
          list +
          '\nGive 3 to 8 numbered-style steps as plain sentences (no numbers at the start), with times and ' +
          'temperatures in °C where useful. If something is ready to eat (like yoghurt or a ready meal), ' +
          'just say how to put it together or heat it.',
      }],
    });

    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      logger.warn('No method returned', { stop_reason: response.stop_reason });
      throw new HttpsError('unavailable', 'No method came back. Try again.');
    }
    return response.parsed_output; // { steps: [...] }
  }),
);
```

### 1b. Replace everything in `functions/index.test.js` with exactly this code

```js
// Unit tests for the Cloud Functions (functions/index.js), with Anthropic mocked so nothing leaves the machine.
const mockParse = jest.fn();
const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => ({
  Anthropic: jest.fn(() => ({ messages: { parse: mockParse }, beta: { messages: { create: mockCreate } } })),
}));
jest.mock('firebase-functions/logger', () => ({ warn: jest.fn(), info: jest.fn(), error: jest.fn() }));

process.env.ANTHROPIC_API_KEY = 'test-key';
const { Anthropic } = require('@anthropic-ai/sdk');
const { suggestRecipes, askCoach } = require('./index');

const auth = { uid: 'u1' };
const prompt = () => mockParse.mock.calls[0][0].messages[0].content;
const ask = (data) => askCoach.run({ data, auth });
const suggest = (data) => suggestRecipes.run({ data, auth });
const recipes = { recipes: [{ name: 'Chilli' }] };

beforeEach(() => {
  jest.clearAllMocks();
  mockParse.mockResolvedValue({ stop_reason: 'end_turn', parsed_output: recipes });
});

describe('suggestRecipes', () => {
  test('refuses callers who are not signed in to Firebase', async () => {
    await expect(suggestRecipes.run({ data: {} })).rejects.toMatchObject({ code: 'unauthenticated' });
    expect(mockParse).not.toHaveBeenCalled();
  });

  test('uses the secret key and the Opus model at low effort, and returns Claude\'s recipes', async () => {
    expect(await suggest({})).toEqual(recipes);
    expect(Anthropic).toHaveBeenCalledWith({ apiKey: 'test-key' });
    expect(mockParse.mock.calls[0][0]).toMatchObject({ model: 'claude-opus-5-5', max_tokens: 8000 });
    expect(mockParse.mock.calls[0][0].output_config.effort).toBe('low');
    expect(mockParse.mock.calls[0][0].output_config.format).toBeDefined(); // structured output schema
  });

  test('without a day: one request for `count` mixed recipes over the days ahead', async () => {
    await suggest({ count: 5, daysAhead: 3, stillToEat: { protein: 300, carb: 600, fat: 120 } });
    expect(mockParse).toHaveBeenCalledTimes(1);
    expect(prompt()).toContain('Suggest 5 different recipes');
    expect(prompt()).toContain('over the next 3 day(s): protein 300 g, carbs 600 g, fat 120 g');
  });

  test('missing macros are sent as 0 and defaults fill the rest', async () => {
    await suggest({});
    expect(prompt()).toContain('protein 0 g, carbs 0 g, fat 0 g');
    expect(prompt()).toContain('Diet: omnivore.');
    expect(prompt()).toContain('Try to use these foods: no preference.');
    expect(prompt()).toContain('Never use these foods or anything made from them: none.');
    expect(prompt()).toContain('at most 6 short, clear steps');
  });

  test('passes the foods to use and to avoid', async () => {
    await suggest({ include: ['rice', 'chicken'], exclude: ['mushrooms'], dietaryPreference: 'pescatarian' });
    expect(prompt()).toContain('Try to use these foods: rice, chicken.');
    expect(prompt()).toContain('Never use these foods or anything made from them: mushrooms.');
    expect(prompt()).toContain('Diet: pescatarian.');
  });

  describe('with a day', () => {
    const prompts = () => mockParse.mock.calls.map((c) => c[0].messages[0].content);
    const day = { day: 'Monday 14 Dec', carbLevel: 'Low carb', stillToEat: { protein: 100, carb: 200, fat: 60 } };

    beforeEach(() => {
      // Each request answers with the meal it was asked for, so we can see they are all put together.
      mockParse.mockImplementation(async ({ messages }) => {
        const meal = ['Breakfast', 'Lunch', 'Snack', 'Dinner'].find((m) => messages[0].content.includes(`a ${m}`) || messages[0].content.includes(`${m} options`));
        return { stop_reason: 'end_turn', parsed_output: { recipes: [{ name: meal, meal }] } };
      });
    });

    test('asks for Breakfast, Lunch, Snack and Dinner at the same time, each sized to its share', async () => {
      const { recipes: got } = await suggest(day);
      expect(mockParse).toHaveBeenCalledTimes(4);
      expect(got.map((r) => r.meal)).toEqual(['Breakfast', 'Lunch', 'Snack', 'Dinner']);
      const [b, l, s, d] = prompts();
      expect(b).toContain('a Breakfast');
      expect(b).toContain('protein 25 g, carbs 50 g, fat 15 g');
      expect(l).toContain('protein 30 g, carbs 60 g, fat 18 g');
      expect(s).toContain('protein 10 g, carbs 20 g, fat 6 g');
      expect(d).toContain('Write exactly 1 recipe: a Dinner');
      expect(d).toContain('protein 35 g, carbs 70 g, fat 21 g');
      for (const p of prompts()) {
        expect(p).toContain('one day of eating for Monday 14 Dec');
        expect(p).toContain('Fuelin carb level that day: Low carb.');
      }
    });

    test('with 3 dinners: one request asks for 3 Dinner options, only one of which is eaten', async () => {
      await suggest({ ...day, dinnerOptions: 3, carbLevel: '' });
      const d = prompts()[3];
      expect(d).toContain('Write exactly 3 different Dinner options');
      expect(d).toContain('Only one will be eaten');
      expect(d).not.toContain('Fuelin carb level');
    });

    test.each([
      [0, 1], [-2, 1], ['abc', 1], [9, 4], [4, 4], [2, 2],
    ])('dinnerOptions %p is kept between 1 and 4 (asks for %p)', async (dinnerOptions, n) => {
      await suggest({ ...day, dinnerOptions });
      expect(prompts()[3]).toContain(n === 1 ? 'Write exactly 1 recipe: a Dinner' : `Write exactly ${n} different Dinner options`);
    });

    test('if some meals fail, the ones that came back are still shown', async () => {
      mockParse.mockImplementation(async ({ messages }) => (messages[0].content.includes('a Lunch')
        ? { stop_reason: 'refusal', parsed_output: null }
        : { stop_reason: 'end_turn', parsed_output: { recipes: [{ name: 'x' }] } }));
      expect((await suggest(day)).recipes).toHaveLength(3);
    });

    test('if every meal fails, the error is shown', async () => {
      mockParse.mockRejectedValue(Object.assign(new Error('overloaded'), { status: 529 }));
      await expect(suggest(day)).rejects.toMatchObject({ code: 'unavailable', message: 'Claude is busy right now. Try again in a minute.' });
    });
  });

  test.each([
    ['none', 'no chilli heat at all'],
    ['mild', 'mild (a little warmth at most)'],
    ['medium', 'medium spicy'],
    ['hot', 'hot and spicy'],
    [undefined, 'mild (a little warmth at most)'],
    ['volcanic', 'mild (a little warmth at most)'],
  ])('spice %p is described as "%s"', async (spice, text) => {
    await suggest({ spice });
    expect(prompt()).toContain(`Spice level for every recipe: ${text}.`);
  });

  test('lists the chosen dinner styles, or says any style is fine', async () => {
    await suggest({ cuisines: ['Mexican', 'Indian'] });
    expect(prompt()).toContain('Dinner styles to use: Mexican, Indian.');
    mockParse.mockClear();
    await suggest({ cuisines: [] });
    expect(prompt()).toContain('Any dinner style is fine.');
    expect(prompt()).toContain('in "cuisine"');
  });

  test('a refusal gives a friendly "try again" error', async () => {
    mockParse.mockResolvedValue({ stop_reason: 'refusal', parsed_output: null });
    await expect(suggest({})).rejects.toMatchObject({ code: 'unavailable', message: 'No recipes came back. Try again.' });
  });

  test('an answer that does not fit the recipe shape gives the same error', async () => {
    mockParse.mockResolvedValue({ stop_reason: 'end_turn', parsed_output: null });
    await expect(suggest({})).rejects.toMatchObject({ code: 'unavailable' });
  });
});

describe('askCoach', () => {
  const chat = [{ role: 'user', text: 'How am I doing?' }];
  const answer = (content, stop_reason = 'end_turn') => ({ stop_reason, content });
  const call = (n = 0) => mockCreate.mock.calls[n][0];

  beforeEach(() => mockCreate.mockResolvedValue(answer([{ type: 'text', text: 'Going well.' }])));

  test('refuses callers who are not signed in to Firebase', async () => {
    await expect(askCoach.run({ data: { fuelinToken: 't', chat } })).rejects.toMatchObject({ code: 'unauthenticated' });
  });

  test('needs a Fuelin sign-in', async () => {
    await expect(ask({ chat })).rejects.toMatchObject({ code: 'failed-precondition', message: 'Sign in to Fuelin first.' });
  });

  test('needs a question', async () => {
    await expect(ask({ fuelinToken: 't', chat: [] })).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(ask({ fuelinToken: 't', chat: 'hello' })).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(ask({ fuelinToken: 't' })).rejects.toMatchObject({ code: 'invalid-argument' });
  });

  test('returns Claude\'s text reply', async () => {
    expect(await ask({ fuelinToken: 't', chat })).toEqual({ reply: 'Going well.' });
  });

  test('joins several text blocks and ignores tool blocks', async () => {
    mockCreate.mockResolvedValue(answer([
      { type: 'mcp_tool_use', name: 'get_week_summary' },
      { type: 'text', text: 'Part one. ' },
      { type: 'mcp_tool_result', is_error: false, content: [] },
      { type: 'text', text: 'Part two.  ' },
    ]));
    expect((await ask({ fuelinToken: 't', chat })).reply).toBe('Part one. Part two.');
  });

  test('connects Claude to Fuelin with the token the app sent, for this question only', async () => {
    await ask({ fuelinToken: 'fuelin-abc', chat });
    expect(call().mcp_servers).toEqual([{ type: 'url', url: 'https://mcp.fuelin.com/mcp', name: 'fuelin', authorization_token: 'fuelin-abc' }]);
    expect(call()).toMatchObject({ model: 'claude-opus-5-5', betas: expect.arrayContaining(['mcp-client-2025-11-20']) });
  });

  test('safety: only read-only Fuelin tools are switched on; tools that change Fuelin stay off', async () => {
    await ask({ fuelinToken: 't', chat });
    const [toolset] = call().tools;
    expect(toolset).toMatchObject({ type: 'mcp_toolset', mcp_server_name: 'fuelin', default_config: { enabled: false } });
    const on = Object.keys(toolset.configs).filter((n) => toolset.configs[n].enabled);
    expect(on).toContain('get_week_summary');
    for (const name of on) expect(name).toMatch(/^(get_|whoami$|suggest_food_for_slot$)/);
    for (const write of ['log_food', 'skip_meal', 'log_weight', 'log_wellbeing', 'refresh_plan', 'undo_last_log', 'update_settings']) {
      expect(toolset.configs[write]).toBeUndefined();
    }
  });

  test('puts today\'s date and the food choices into the coach instructions', async () => {
    await ask({ fuelinToken: 't', chat, include: ['oats'], exclude: ['tofu'] });
    expect(call().system).toContain('Foods they like to include: oats.');
    expect(call().system).toContain('Foods they never want: tofu.');
    expect(call().system).toMatch(/Today is \w+day,? \d{1,2} \w+ \d{4}\./);
    mockCreate.mockClear();
    await ask({ fuelinToken: 't', chat });
    expect(call().system).toContain('Foods they like to include: none given.');
  });

  test('sends only the last 20 messages, with roles cleaned up and text as strings', async () => {
    const long = Array.from({ length: 25 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `m${i}` }));
    long.push({ role: 'system', text: 42 }, { role: 'user' });
    await ask({ fuelinToken: 't', chat: long });
    const msgs = call().messages;
    expect(msgs).toHaveLength(20);
    expect(msgs[0]).toEqual({ role: 'assistant', content: 'm7' }); // oldest 7 dropped
    expect(msgs[17]).toEqual({ role: 'user', content: 'm24' });
    expect(msgs[18]).toEqual({ role: 'user', content: '42' }); // unknown role becomes user, number becomes text
    expect(msgs[19]).toEqual({ role: 'user', content: '' }); // missing text becomes ''
  });

  test('when Claude pauses a long turn, sends the conversation back so it carries on', async () => {
    const seen = [];
    mockCreate.mockImplementation(async (req) => {
      seen.push(req.messages.length);
      return seen.length === 1
        ? answer([{ type: 'mcp_tool_use', name: 'get_day' }], 'pause_turn')
        : answer([{ type: 'text', text: 'Done.' }]);
    });
    expect((await ask({ fuelinToken: 't', chat })).reply).toBe('Done.');
    expect(seen).toEqual([1, 2]); // second call includes the paused assistant turn
    expect(mockCreate.mock.calls[1][0].messages[1]).toEqual({ role: 'assistant', content: [{ type: 'mcp_tool_use', name: 'get_day' }] });
  });

  test('gives up with "took too long" after 4 pauses in a row', async () => {
    mockCreate.mockResolvedValue(answer([], 'pause_turn'));
    await expect(ask({ fuelinToken: 't', chat })).rejects.toMatchObject({ code: 'deadline-exceeded' });
    expect(mockCreate).toHaveBeenCalledTimes(4);
  });

  test('a refusal gives a polite reply instead of an error', async () => {
    mockCreate.mockResolvedValue(answer([], 'refusal'));
    expect((await ask({ fuelinToken: 't', chat })).reply).toMatch(/can't help with that one/);
  });

  test('no text and a failed Fuelin tool means the Fuelin sign-in expired', async () => {
    mockCreate.mockResolvedValue(answer([{ type: 'mcp_tool_result', is_error: true, content: [] }]));
    await expect(ask({ fuelinToken: 't', chat })).rejects.toMatchObject({ code: 'unauthenticated', message: 'Fuelin sign-in expired. Sign in again.' });
  });

  test('a failed Fuelin tool is fine if Claude still answered', async () => {
    mockCreate.mockResolvedValue(answer([{ type: 'mcp_tool_result', is_error: true }, { type: 'text', text: 'Without Fuelin: eat well.' }]));
    expect((await ask({ fuelinToken: 't', chat })).reply).toBe('Without Fuelin: eat well.');
  });

  test('no text at all gives a friendly fallback reply', async () => {
    mockCreate.mockResolvedValue(answer([{ type: 'text', text: '   ' }]));
    expect((await ask({ fuelinToken: 't', chat })).reply).toBe('I had nothing to say to that. Try asking another way.');
  });
});
```

### 1c. Check

```bash
npm run test:regression
```

Lint must show no errors and every test must pass (278 tests: 3 new).
If anything fails, fix only what this step changed, then run it again.

### 1d. Commit

```bash
git add functions/index.js functions/index.test.js steps/43-faster-recipes.md
git commit -m "Recipes: ask for each meal at the same time, lighter thinking"
git push
```

Then stop and tell Claire: "Part 1 is done. Now do Part 2."

## Part 2 (Claire): put the recipe function online and time it

1. In the Mac **Terminal** app:

   ```bash
   cd ~/Recipe_app
   firebase deploy --only functions:suggestRecipes
   ```

   It should finish with "Deploy complete!".

2. Start the app (`npx expo start`, scan the QR code). On **Recipes**, tap **New ideas for this day** 3 times. Write down the middle "Ready in … seconds".
3. Look at the recipes. They should still be a breakfast, lunch, snack and 3 dinners, using your foods and dinner styles, and never your "never" foods. If they look worse than before, say so in the Claude thread.

## Done when

- ☐ `npm run test:regression` passes (278 tests)
- ☐ Committed and pushed
- ☐ Deployed, and you have an "after" time for Recipes

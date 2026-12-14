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
- Keep answers short and easy to read on a phone: about 150 words at most, unless the
  athlete asks for a full meal plan. Use plain text, not tables.
- Read only the Fuelin data the question needs, usually one or two tools.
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
        output_config: { effort: 'low' },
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

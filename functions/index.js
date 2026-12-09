// Recipe App Cloud Functions.
// suggestRecipes: asks Claude for recipes that fit the macros still to eat (this week, or one chosen day).
// askCoach: the nutrition coach chat, further down.
// The Anthropic key is a Firebase secret (ANTHROPIC_API_KEY) and never ships in the app.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const { Anthropic } = require('@anthropic-ai/sdk');
const { zodOutputFormat } = require('@anthropic-ai/sdk/helpers/zod');
const { z } = require('zod');

const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');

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

// Called from the app (signed in to Firebase). Input: stillToEat, include, exclude, dietaryPreference, and for one
// day also day, carbLevel, cuisines, spice and dinnerOptions. Returns { recipes: [...] }.
exports.suggestRecipes = onCall(
  { secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 300, memory: '512MiB', region: 'europe-west2' },
  async (request) => {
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
    const extras =
      `Spice level for every recipe: ${SPICE[spice] || SPICE.mild}.\n` +
      (cuisines.length
        ? `Dinner styles to use: ${cuisines.join(', ')}. Make each Dinner a different one of these styles where possible.\n`
        : 'Any dinner style is fine.\n') +
      'Put the cuisine style of each recipe (for example Mexican, Italian or British) in "cuisine".\n';

    const what = day
      ? `Plan one day of eating for ${day}: exactly ${3 + dinners} recipes: one Breakfast, one Lunch, one Snack and ` +
        (dinners > 1 ? `${dinners} different Dinner options to choose between` : 'one Dinner') +
        ' (put that word in "meal"), for an endurance athlete in the UK.\n' +
        `Still to eat that day: protein ${stillToEat.protein || 0} g, carbs ${stillToEat.carb || 0} g, ` +
        `fat ${stillToEat.fat || 0} g.${carbLevel ? ` Fuelin carb level: ${carbLevel}.` : ''} ` +
        (dinners > 1
          ? 'Only one Dinner will be eaten, so size them so that Breakfast + Lunch + Snack + any one Dinner comes close to those numbers.\n'
          : 'Size the recipes so that one serving of each, added together, comes close to those numbers.\n')
      : `Suggest ${count} different recipes (a mix of breakfast, lunch and dinner) for an endurance athlete in the UK.\n` +
        `Still to eat over the next ${daysAhead} day(s): protein ${stillToEat.protein || 0} g, ` +
        `carbs ${stillToEat.carb || 0} g, fat ${stillToEat.fat || 0} g. Size each serving so a day of meals fits that.\n`;

    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'medium', format: zodOutputFormat(RecipeList) },
      messages: [{
        role: 'user',
        content:
          what +
          `Diet: ${dietaryPreference}.\n` +
          extras +
          `Try to use these foods: ${include.join(', ') || 'no preference'}.\n` +
          `Never use these foods or anything made from them: ${exclude.join(', ') || 'none'}.\n` +
          'Use metric quantities, realistic macros per serving, a UK supermarket aisle for each ingredient ' +
          '(Fruit & veg, Meat, Dairy, Bakery, Tins & jars, Dried goods, Frozen, Herbs & spices, Other), and short clear steps.',
      }],
    });

    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      logger.warn('No recipes returned', { stop_reason: response.stop_reason });
      throw new HttpsError('unavailable', 'No recipes came back. Try again.');
    }
    return response.parsed_output; // { recipes: [...] }
  },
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
  async (request) => {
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
  },
);

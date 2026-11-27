// Recipe App Cloud Functions.
// suggestRecipes: asks Claude for recipes that fit the macros still to eat this week.
// The Anthropic key is a Firebase secret (ANTHROPIC_API_KEY) and never ships in the app.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const { Anthropic } = require('@anthropic-ai/sdk');
const { zodOutputFormat } = require('@anthropic-ai/sdk/helpers/zod');
const { z } = require('zod');

const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');

const Ingredient = z.object({
  item: z.string(),
  quantity: z.number(),
  unit: z.string(),
  aisle: z.string(),
});
const Recipe = z.object({
  name: z.string(),
  meal: z.string(),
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
    } = request.data || {};

    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'medium', format: zodOutputFormat(RecipeList) },
      messages: [{
        role: 'user',
        content:
          `Suggest ${count} different recipes (a mix of breakfast, lunch and dinner) for an endurance athlete in the UK.\n` +
          `Still to eat over the next ${daysAhead} day(s): protein ${stillToEat.protein || 0} g, ` +
          `carbs ${stillToEat.carb || 0} g, fat ${stillToEat.fat || 0} g. Size each serving so a day of meals fits that.\n` +
          `Diet: ${dietaryPreference}.\n` +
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

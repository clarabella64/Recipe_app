# Step: the Coach function (your nutrition agent, in the cloud)

Instructions for the AI assistant. Do every part below, in order. Don't change anything else.

Why: Claire built a nutrition agent in Python (`~/my-agent/nutrition_agent.py`) that chats with Claude and reads her Fuelin plan. This step puts the same agent into the app's Firebase backend as a new function called `askCoach`, so the app can use it from a phone. It uses the same coaching instructions as her Python agent. Claude talks to Fuelin directly through Anthropic's MCP connector, so the function needs no MCP code. The phone sends Claire's Fuelin sign-in with each question; the function uses it for that one question and never saves it.

Safety: the coach can only use Fuelin tools that READ data. Tools that change Fuelin (log_food, skip_meal, log_weight, log_wellbeing, refresh_plan, undo_last_log, update_settings) are switched off.

## 1. Add this code to the END of `functions/index.js`

Leave the existing `suggestRecipes` code exactly as it is. Add this underneath it:

```js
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
```

## 2. Check the code

In the terminal, from the project folder, run:

```bash
node --check functions/index.js
```

It should print nothing. If it prints an error, fix it and run it again.

## 3. Deploy only the new function

```bash
firebase deploy --only functions:askCoach
```

Wait for `Deploy complete!`. It can take a few minutes. The Anthropic key is already saved in Firebase from Step 6, so nothing else needs setting up.

## 4. Don't commit secrets

Run `git status`. Make sure no `.env` file or `.fuelin_auth.json` file is listed. Then commit:

```bash
git add functions/index.js steps/11-coach-function.md
git commit -m "Add askCoach function (nutrition agent)"
```

Tell Claire: "The coach is live in Firebase. Next is Step 12, which adds the Coach tab to the app."

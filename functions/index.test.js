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

  test('thinks lightly and keeps answers short, so replies come back quickly', async () => {
    await ask({ fuelinToken: 't', chat });
    expect(call().output_config.effort).toBe('low');
    expect(call().system).toContain('about 150 words at most');
  });
});

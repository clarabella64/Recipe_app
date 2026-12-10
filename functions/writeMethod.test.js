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

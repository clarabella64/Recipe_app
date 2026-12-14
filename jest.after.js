// Runs before every app test, after Jest has started.
// The app remembers the last week read from Fuelin for a minute (src/services/macros.js),
// so each test starts with nothing remembered from the test before.
beforeEach(async () => {
  const macros = jest.requireActual('./src/services/macros');
  await macros.forgetWeek();
});

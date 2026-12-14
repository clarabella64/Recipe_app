// Jest configuration for Recipe App.
// Three test projects run together with `npm test`, or one at a time with --selectProjects:
//   unit        fast tests for one file at a time (maths, services, UI pieces), next to the code: src/**/*.test.js
//   functional  whole screens driven like a user would (tap, type, read), in tests/functional/
//   functions   the Firebase Cloud Functions, run in plain Node with Anthropic mocked, in functions/
// See testing.md for what each suite covers and how the regression pack uses them.

// These packages ship untranspiled code, so let Babel process them.
const transformIgnorePatterns = [
  'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|react-navigation|@react-navigation/.*|firebase|@firebase/.*))',
];

// Settings shared by the two app projects (they run inside the Expo/React Native test environment).
const app = {
  preset: 'jest-expo',
  transformIgnorePatterns,
  setupFiles: ['<rootDir>/jest.setup.js'],
  setupFilesAfterEnv: ['<rootDir>/jest.after.js'],
};

module.exports = {
  projects: [
    { ...app, displayName: 'unit', testMatch: ['<rootDir>/src/**/*.test.js'] },
    { ...app, displayName: 'functional', testMatch: ['<rootDir>/tests/functional/**/*.test.js'] },
    {
      displayName: 'functions',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/functions/**/*.test.js'],
      testPathIgnorePatterns: ['/node_modules/'],
    },
  ],
  collectCoverageFrom: [
    'App.js',
    'src/**/*.js',
    'functions/index.js',
    '!**/*.test.js',
  ],
  // The regression pack fails if coverage drops below these, so new code must come with tests.
  coverageThreshold: {
    global: { statements: 90, branches: 85, functions: 85, lines: 90 },
  },
};

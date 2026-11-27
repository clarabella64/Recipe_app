// Jest configuration for Recipe App (same approach as Championes).
module.exports = {
  preset: 'jest-expo',
  // These packages ship untranspiled code, so let Babel process them.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|react-navigation|@react-navigation/.*|firebase|@firebase/.*))',
  ],
  testMatch: ['**/*.test.js'],
  // The Firebase function has its own packages; app tests don't look in there.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/functions/'],
  collectCoverageFrom: ['src/utils/**/*.js', 'src/services/preferences.js', '!**/*.test.js'],
};

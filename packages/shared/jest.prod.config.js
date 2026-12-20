// Runs the same suite with production-only branches (`!__DEV__`) enabled.
// The default `jest.config.js` sets __DEV__ to true because the seed-data tests
// expect it; this config exists so release-sensitive code is covered too.
const base = require('./jest.config');

module.exports = {
  ...base,
  globals: {
    ...(base.globals ?? {}),
    __DEV__: false,
  },
};

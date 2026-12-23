const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.maxWorkers = Math.min(config.maxWorkers ?? 4, 4);

module.exports = config;

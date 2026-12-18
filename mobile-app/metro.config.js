const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Keep Expo Router's entry and replace its route context only for fixture development bundles.
  if (context.dev && process.env.EXPO_PUBLIC_UI_FIXTURES === '1' && moduleName === 'expo-router/_ctx') {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'src/dev/fixtures/router-context.js') };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;

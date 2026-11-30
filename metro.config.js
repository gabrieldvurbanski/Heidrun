// Metro é o empacotador do React Native.
// `withNativeWind` faz ele processar o CSS global com o Tailwind.
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

module.exports = withNativeWind(config, { input: './src/global.css' });

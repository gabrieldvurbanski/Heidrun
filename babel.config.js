// Babel transforma o código antes de rodar.
// O NativeWind precisa deste ajuste para entender as classes `className`.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  };
};
